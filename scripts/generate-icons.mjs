// Rasterizes public/icons/icon.svg into the PNG icons the web app manifest needs.
// Run after changing the SVG: `npm run icons`. Uses the Chromium that Playwright already provides.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const svg = await readFile(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

/** size: output px; padding: share of each side left empty (maskable safe zone); round: keep rounded corners. */
const outputs = [
  { file: 'icon-192.png', size: 192, padding: 0, background: 'transparent' },
  { file: 'icon-512.png', size: 512, padding: 0, background: 'transparent' },
  { file: 'icon-maskable-512.png', size: 512, padding: 0.1, background: '#f7e9c6' },
  { file: 'apple-touch-icon.png', size: 180, padding: 0.06, background: '#f7e9c6' },
];

const browser = await chromium.launch();
try {
  for (const { file, size, padding, background } of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const inner = Math.round(size * (1 - 2 * padding));
    await page.setContent(
      `<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${background}">` +
        `<img src="${dataUrl}" width="${inner}" height="${inner}"></body></html>`,
    );
    await page.screenshot({
      path: new URL(`../public/icons/${file}`, import.meta.url).pathname,
      omitBackground: background === 'transparent',
    });
    await page.close();
    console.log(`wrote public/icons/${file}`);
  }
} finally {
  await browser.close();
}
