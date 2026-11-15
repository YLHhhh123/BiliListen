'use strict';
/**
 * 生成跨平台大尺寸 PNG 图标：build/icon.svg → build/icon-1024.png
 *
 * 为什么单独一个脚本：app-builder（electron-builder 的图标转换器）要求
 * PNG ≥ 512x512 才肯生成 icns（ERR_ICON_TOO_SMALL），而 make-icon.js 的
 * 最大尺寸是 256。这里用同样的 Electron Chromium 光栅化路径渲染 1024，
 * 质量和 Windows 图标完全一致。
 *
 * 用法：npx electron scripts/make-icon-large.js
 */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const SIZE = parseInt(process.env.ICON_LARGE_SIZE || '1024', 10);
const root = path.join(__dirname, '..');
const svgPath = path.join(root, 'build', 'icon.svg');
const outPng = path.join(root, 'build', `icon-${SIZE}.png`);
const tmpDir = path.join(root, 'build', '.tmp-large');

app.disableHardwareAcceleration();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  try {
    fs.mkdirSync(tmpDir, { recursive: true });
    const svg = fs.readFileSync(svgPath, 'utf8');
    const win = new BrowserWindow({
      width: SIZE,
      height: SIZE,
      x: -4000,
      y: -4000,
      show: true,
      skipTaskbar: true,
      focusable: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      useContentSize: true,
      webPreferences: { backgroundThrottling: false },
    });
    const htmlPath = path.join(tmpDir, 'icon-large.html');
    fs.writeFileSync(
      htmlPath,
      `<!doctype html><html><head><meta charset="utf-8"><style>
        html,body{margin:0;padding:0;background:transparent;overflow:hidden}
        svg{display:block;width:${SIZE}px;height:${SIZE}px}
      </style></head><body>${svg}</body></html>`,
      'utf8',
    );
    await win.loadFile(htmlPath);
    await wait(260);
    const img = await win.webContents.capturePage();
    const png = img.toPNG();
    const { width, height } = img.getSize();
    win.destroy();
    if (!png || png.length < 100) throw new Error('渲染为空');
    if (width !== SIZE || height !== SIZE) throw new Error(`实际 ${width}x${height}`);
    fs.writeFileSync(outPng, png);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    console.log(`[icon-large] 已生成 ${outPng}  ${png.length} B  ${width}x${height}`);
    app.exit(0);
  } catch (e) {
    console.error('[icon-large] 失败', e.message || e);
    app.exit(1);
  }
});
