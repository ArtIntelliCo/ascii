import { expect, test } from '@playwright/test';
import { decodeCard, encodeCard } from '../src/card/link';
import uk from '../src/i18n/uk.json' with { type: 'json' };

const specs = { sakura: { text: { type: 'text', max: 120 } } } as const;
const alone = uk.sceneAlt.sakura;

test('пустое поле — картинка без надписи, стёртый текст исчезает', async ({ page }) => {
  await page.goto('/s/sakura/');
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', alone);
  await page.fill('#text', 'Катя');
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', `${alone}. Катя`);
  await page.fill('#text', '');
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', alone);
});

test('картинкой без надписи можно поделиться', async ({ page, context }) => {
  await page.goto('/s/sakura/');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.click('#share');
  const url = await page.inputValue('#link');
  const r = decodeCard(new URL(url).hash, specs);
  expect(r?.ok && r.call.params.text).toBe('');
  const other = await context.newPage();
  await other.goto('/s/sakura/' + encodeCard({ scene: 'sakura', params: { text: '' } }));
  await expect(other.locator('body')).toHaveClass(/card/);
  await expect(other.locator('#scene')).toHaveAttribute('aria-label', alone);
});

test('подпись поля говорит, что текст не обязателен', async ({ page }) => {
  await page.goto('/s/sakura/');
  await expect(page.locator('label[for=text]')).toContainText(/необов/);
});
