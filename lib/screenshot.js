const puppeteer = require('puppeteer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const os = require('os');

const PRESETS = {
  mobile: {
    width: 750,
    height: 1334,
    deviceScaleFactor: 1,
    isMobile: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1'
  },
  desktop: {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    isMobile: false,
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  }
};

async function capture(url, options = {}) {
  const {
    output = path.join(os.homedir(), 'Desktop', 'screenshot.png'),
    mode = 'mobile',
    width,
    delay = 2000,
    verbose = true
  } = options;

  const preset = PRESETS[mode] || PRESETS.mobile;
  const viewportWidth = width || preset.width;
  const viewportHeight = preset.height;

  const log = (...args) => verbose && console.log(...args);
  const tempDir = path.join(os.tmpdir(), `eazylongshot_${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  let browser;

  try {
    log(`🔄 启动浏览器...`);
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--hide-scrollbars'
      ]
    });

    const page = await browser.newPage();

    await page.setUserAgent(preset.userAgent);
    await page.setViewport({
      width: viewportWidth,
      height: viewportHeight,
      deviceScaleFactor: preset.deviceScaleFactor,
      isMobile: preset.isMobile
    });

    log(`📡 加载页面：${url}`);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 });

    // 处理懒加载：将 data-src 等属性赋值给 src
    log(`🔧 处理懒加载图片...`);
    await page.evaluate(() => {
      document.querySelectorAll('img').forEach(img => {
        const src =
          img.getAttribute('data-src') ||
          img.getAttribute('data-original') ||
          img.getAttribute('data-original-src') ||
          img.getAttribute('data-lazy-src') ||
          img.getAttribute('data-backup-src');
        if (src) {
          img.src = src;
          img.removeAttribute('loading');
        }
        img.style.visibility = 'visible';
        img.style.opacity = '1';
      });
    });

    // 慢速滚动触发所有懒加载
    log(`📜 滚动页面以触发所有懒加载...`);
    await page.evaluate(async () => {
      const step = 400;
      const interval = 250;
      let current = 0;
      const total = document.documentElement.scrollHeight;
      while (current < total) {
        window.scrollTo(0, current);
        current += step;
        await new Promise(r => setTimeout(r, interval));
      }
      window.scrollTo(0, total);
      await new Promise(r => setTimeout(r, 800));
    });

    // 二次处理（滚动后可能有新出现的懒加载元素）
    await page.evaluate(() => {
      document.querySelectorAll('img[data-src]').forEach(img => {
        img.src = img.getAttribute('data-src');
        img.removeAttribute('data-src');
      });
    });

    await page.evaluate(() => window.scrollTo(0, 0));
    await new Promise(r => setTimeout(r, 800));

    // 等待所有图片加载完成
    log(`🖼️  等待所有图片加载完成...`);
    await page.evaluate(async () => {
      await Promise.all(
        Array.from(document.querySelectorAll('img')).map(img => {
          if (img.complete && img.naturalHeight !== 0) return;
          return new Promise(resolve => {
            img.onload = resolve;
            img.onerror = resolve;
            setTimeout(resolve, 15000);
          });
        })
      );
    });

    await new Promise(r => setTimeout(r, delay));

    // 统计图片
    const imageStats = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      let loaded = 0;
      imgs.forEach(img => {
        if (img.complete && img.naturalHeight !== 0) loaded++;
      });
      return { total: imgs.length, loaded };
    });
    log(`📊 图片加载：${imageStats.loaded}/${imageStats.total}`);

    const pageHeight = await page.evaluate(
      () => document.documentElement.scrollHeight
    );
    log(`📐 页面高度：${pageHeight}px`);

    // 分段截图
    log(`📸 开始分段截图...`);
    const segments = Math.ceil(pageHeight / viewportHeight);
    const segmentFiles = [];

    for (let i = 0; i < segments; i++) {
      const scrollY = i * viewportHeight;
      const currentHeight = Math.min(viewportHeight, pageHeight - scrollY);

      await page.evaluate(y => window.scrollTo(0, y), scrollY);
      await new Promise(r => setTimeout(r, 500));

      const segFile = path.join(tempDir, `seg_${i}.png`);
      await page.screenshot({ path: segFile, fullPage: false });

      // 如果最后一段不满整个 viewport，从底部裁剪正确高度
      if (currentHeight < viewportHeight) {
        const croppedFile = path.join(tempDir, `seg_${i}_c.png`);
        await sharp(segFile)
          .extract({
            left: 0,
            top: viewportHeight - currentHeight,
            width: viewportWidth,
            height: currentHeight
          })
          .toFile(croppedFile);
        fs.unlinkSync(segFile);
        segmentFiles.push({ path: croppedFile, height: currentHeight });
      } else {
        segmentFiles.push({ path: segFile, height: currentHeight });
      }

      verbose &&
        process.stdout.write(`\r  进度：${i + 1}/${segments}`);
    }
    verbose && console.log('');

    // 拼接所有分段
    log(`🔗 拼接截图...`);
    let yOffset = 0;
    const composites = segmentFiles.map(seg => {
      const composite = { input: seg.path, top: yOffset, left: 0 };
      yOffset += seg.height;
      return composite;
    });

    await sharp({
      create: {
        width: viewportWidth,
        height: pageHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .composite(composites)
      .png()
      .toFile(output);

    segmentFiles.forEach(seg => fs.unlinkSync(seg.path));
    fs.rmdirSync(tempDir);
    await browser.close();

    const finalSize = (fs.statSync(output).size / 1024 / 1024).toFixed(2);
    log(`\n✅ 截图完成！`);
    log(`📁 保存路径：${output}`);
    log(`📊 文件大小：${finalSize} MB`);
    log(`📐 尺寸：${viewportWidth} × ${pageHeight}`);

    return { output, width: viewportWidth, height: pageHeight };
  } catch (err) {
    if (browser) await browser.close();
    if (fs.existsSync(tempDir))
      fs.rmSync(tempDir, { recursive: true, force: true });
    throw err;
  }
}

module.exports = { capture };
