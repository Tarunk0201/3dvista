// Headless screenshots of the viewer for visual checks.
// Usage: node scripts/shoot.mjs <outDir> [desktop|mobile] [url]
// Requires a running dev server (npm run dev) and a local Chrome.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2] ?? 'shots';
const skin = process.argv[3] ?? 'desktop';
const url = process.argv[4] ?? `http://localhost:5173/${skin === 'intro' ? '' : '?skipintro=1'}`;
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const ctx =
  skin === 'mobile'
    ? await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
    : await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('console', (m) => console.log(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));

const shot = async (name) => {
  await page.screenshot({ path: path.join(out, `${skin}_${name}.png`) });
  console.log('shot', name);
};
const pause = (ms) => page.waitForTimeout(ms);

await page.goto(url);
await page.waitForSelector('#gate.ready', { timeout: 120000 });
await shot('00_gate');
await page.click('.gate-btn');

if (skin === 'intro') {
  // frames at roughly the reference timestamps (seconds after the click)
  let t = 0;
  for (const at of [1.5, 5.5, 9.5, 14, 17.5, 21, 25.5]) {
    await pause((at - t) * 1000);
    t = at;
    await shot(`t${String(at).replace('.', '_')}s`);
  }
  await browser.close();
  process.exit(0);
}

await pause(3800);
await shot('01_overview');

if (skin === 'desktop') {
  await page.click('.cbtn[data-c=paint]');
  await pause(1300);
  await page.click('.panel .swatch[data-i="1"]');
  await pause(300);
  await shot('02_paint_red');
  await page.click('.cbtn[data-c=interior]');
  await pause(2000);
  await page.click('.panel .swatch[data-i="1"]');
  await pause(300);
  await shot('03_interior_top');
  await page.click('.cbtn[data-c=wheels]');
  await pause(1300);
  await page.click('.panel .swatch[data-i="1"]');
  await pause(900);
  await shot('04_wheels_black');
  await page.click('.panel .swatch[data-i="2"]');
  await pause(900);
  await shot('04b_wheels_gold');
  await page.click('.cbtn[data-c=trunk]');
  await pause(1600);
  await shot('04c_trunk_button');
  await page.click('.cbtn[data-c=doors]');
  await pause(1600);
  await shot('05_doors');
  await page.click('.nav-item[data-section=specs]');
  await pause(1400);
  await shot('06_specs');
  await page.click('.nav-item[data-section=interior]');
  await pause(1400);
  await shot('07_nav_interior');
  await page.click('.nav-item[data-section=trunk]');
  await pause(1500);
  await shot('08_trunk');
  await page.click('.nav-item[data-section=lights]');
  await pause(1300);
  await page.click('.cbtn[data-c=lights]');
  await pause(1500);
  await shot('09_lights_on');
  await page.click('.bl-night');
  await pause(1600);
  await shot('10_night');
  await page.click('.bl-night');
  await pause(1200);
  await page.click('.bl-reset');
  await pause(1500);
  await shot('11_reset');
} else {
  await page.click('.m-views');
  await pause(600);
  await shot('02_views');
  await page.click('.m-custom');
  await pause(400);
  await page.click('.cbtn[data-c=paint]');
  await pause(1400);
  await shot('03_paint');
}
await browser.close();
