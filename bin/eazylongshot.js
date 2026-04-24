#!/usr/bin/env node

const path = require('path');
const os = require('os');
const { capture } = require('../lib/screenshot');

const args = process.argv.slice(2);

if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log(`
eazylongshot — Full-page screenshot tool with smart lazy-load support

Usage:
  eazylongshot <url> [options]

Options:
  -o, --output <file>    Output file path (default: ~/Desktop/screenshot.png)
  -m, --mobile           Mobile viewport, 750px wide (default)
  -d, --desktop          Desktop viewport, 1440px wide
  -w, --width <px>       Custom viewport width
  --delay <ms>           Extra wait time after load (default: 2000)
  -h, --help             Show this help

Examples:
  eazylongshot "https://mp.weixin.qq.com/s/xxx"
  eazylongshot "https://example.com" -o ~/Desktop/article.png
  eazylongshot "https://example.com" --desktop -w 1280
  `);
  process.exit(0);
}

const url = args[0];
const options = {};

for (let i = 1; i < args.length; i++) {
  const arg = args[i];
  if (arg === '-o' || arg === '--output') {
    options.output = path.resolve(args[++i]);
  } else if (arg === '-m' || arg === '--mobile') {
    options.mode = 'mobile';
  } else if (arg === '-d' || arg === '--desktop') {
    options.mode = 'desktop';
  } else if (arg === '-w' || arg === '--width') {
    options.width = parseInt(args[++i], 10);
  } else if (arg === '--delay') {
    options.delay = parseInt(args[++i], 10);
  }
}

if (!options.output) {
  const timestamp = new Date().toISOString().slice(0, 10);
  options.output = path.join(os.homedir(), 'Desktop', `screenshot_${timestamp}.png`);
}

capture(url, options).catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
