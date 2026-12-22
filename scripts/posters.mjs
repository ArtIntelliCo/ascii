// Неподвижные кадры сцен: для браузеров без WebGL2 и для превью в мессенджерах.
import { mkdirSync, readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const names = readdirSync('src/scenes').filter((f) => f.endsWith('.js') && !['kit.js', 'clay.js'].includes(f)).map((f) => f.slice(0, -3));
const server = await createServer({ configFile: false, logLevel: 'error', server: { port: 4398 } });
await server.listen();
const browser = await chromium.launch();
try {
  for (const [dir, viewport, deviceScaleFactor] of [['thumbs', { width: 320, height: 400 }, 1.5], ['posters', { width: 390, height: 844 }, 2], ['og', { width: 1200, height: 630 }, 1]]) {
    mkdirSync(`public/${dir}`, { recursive: true });
    for (const name of names) {
      const page = await browser.newPage({ viewport, deviceScaleFactor });
      page.on('pageerror', (e) => console.error(e));
      await page.goto(`http://localhost:4398/scripts/poster.html?scene=${name}`);
      await page.waitForSelector('body[data-ready]', { timeout: 20_000 });
      await page.screenshot({ path: `public/${dir}/${name}.jpg`, type: 'jpeg', quality: 82 });
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
