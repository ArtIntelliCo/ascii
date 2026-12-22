import { expect, test } from '@playwright/test';
import { encodeCard } from '../src/card/link';

for (const [width, height] of [[390, 844], [360, 640], [320, 568]] as const)
  test(`телефон ${width}×${height}: картинка на 90 % экрана, под ней видны кнопки, остальное прокручивается`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/ru/s/tree/');
    const box = async (id: string) => (await page.locator(id).boundingBox())!;
    const stage = await box('#stage');
    expect(stage.y).toBe(0);
    expect(stage.width).toBe(width);
    expect(stage.height / height).toBeGreaterThan(0.885);
    expect(stage.height / height).toBeLessThan(0.91);
    const row = await box('#settings');
    for (const id of ['#settings', '#share', '#pause', '#again']) {
      const b = await box(id);
      expect(b.y).toBe(row.y);
      expect(b.y + b.height).toBeLessThanOrEqual(height);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    }
    await expect(page.locator('#text')).not.toBeInViewport();
    await page.click('#settings');
    await expect(page.locator('#text')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.looks')).toBeInViewport({ ratio: 1 });
    // Пока настраиваем, низ картинки с надписью остаётся на виду.
    const after = await box('#stage');
    expect(after.y + after.height).toBeGreaterThan(height * 0.35);
  });

test('получатель на телефоне тоже видит картинку на 90 %', async ({ page }) => {
  await page.goto('/s/cat/' + encodeCard({ scene: 'cat', params: { text: 'Катя' } }));
  await page.locator('#stage').click();
  await expect(page.locator('#makeYours')).toBeInViewport({ ratio: 1 });
  const b = (await page.locator('#stage').boundingBox())!;
  expect(b.height / 844).toBeGreaterThan(0.885);
});

test('ссылка скопирована: сообщение видно без прокрутки', async ({ page }) => {
  await page.goto('/ru/s/tree/');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }));
  await page.click('#share');
  await expect(page.locator('#status')).toBeInViewport({ ratio: 1 });
});

test('на компьютере кнопки «Настроить» нет: поле и так на виду', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ru/s/tree/');
  await expect(page.locator('#settings')).toBeHidden();
  await expect(page.locator('#text')).toBeInViewport();
});
