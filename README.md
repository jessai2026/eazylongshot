# eazylongshot

A CLI tool to capture **full-page screenshots** of any webpage, with smart lazy-load handling and segment-stitch technology.

全页面长截图工具，智能处理懒加载，分段截图无缝拼接，告别截图重复与内容缺失。

---

## Features / 特性

- ✅ **Full-page capture** — captures the entire scrollable page, no more cut-off content
- ✅ **Smart lazy-load** — handles `data-src`, `data-original`, `data-lazy-src` and more
- ✅ **Segment & stitch** — eliminates the duplicate-content bug in long-page screenshots
- ✅ **Mobile & desktop** — switch viewports with a single flag
- ✅ **Works with WeChat articles** — handles mp.weixin.qq.com out of the box

---

## Install / 安装

```bash
npm install -g eazylongshot
```

Or use without installing / 无需安装直接使用：

```bash
npx eazylongshot "https://example.com"
```

---

## Usage / 使用方法

```bash
eazylongshot <url> [options]
```

### Options

| Flag | Description | Default |
|------|-------------|---------|
| `-o, --output <file>` | Output file path | `~/Desktop/screenshot_<date>.png` |
| `-m, --mobile` | Mobile viewport (750px) | ✅ default |
| `-d, --desktop` | Desktop viewport (1440px) | — |
| `-w, --width <px>` | Custom viewport width | — |
| `--delay <ms>` | Extra wait time after load | `2000` |
| `-h, --help` | Show help | — |

### Examples / 示例

```bash
# Basic usage / 基础用法
eazylongshot "https://mp.weixin.qq.com/s/xxx"

# Save to a specific path / 指定保存路径
eazylongshot "https://example.com" -o ~/Desktop/article.png

# Desktop mode / 桌面端模式
eazylongshot "https://example.com" --desktop

# Custom width + extra delay / 自定义宽度+等待时间
eazylongshot "https://example.com" -w 1280 --delay 5000
```

---

## Programmatic API / 编程接口

```js
const { capture } = require('eazylongshot');

await capture('https://example.com', {
  output: '/path/to/output.png',
  mode: 'mobile',      // 'mobile' | 'desktop'
  width: 750,          // custom viewport width
  delay: 2000,         // extra wait ms after load
  verbose: true        // print progress logs
});
```

---

## How it works / 工作原理

1. **Load** — Opens the page in a headless browser with realistic User-Agent
2. **Trigger lazy-load** — Rewrites `data-src` → `src` for all images
3. **Slow scroll** — Scrolls the full page at human speed to trigger scroll-based lazy loaders
4. **Wait** — Waits for all images to finish loading
5. **Segment capture** — Takes viewport-sized screenshots while scrolling
6. **Stitch** — Merges all segments into one seamless long image using `sharp`

---

## Requirements / 系统要求

- Node.js >= 16
- macOS / Linux / Windows

---

## License

MIT
