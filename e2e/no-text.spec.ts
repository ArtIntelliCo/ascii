import { expect, test, type Page } from '@playwright/test';
import { decodeCard, encodeCard } from '../src/card/link';
import ru from '../src/i18n/ru.json' with { type: 'json' };
import uk from '../src/i18n/uk.json' with { type: 'json' };

const specs = { sakura: { text: { type: 'text', max: 120 } } } as const;
const alone = uk.sceneAlt.sakura;

test('пустое поле — картинка без надписи, стёртый текст исчезает', async ({ page }) => {
  await page.goto('/s/sakura/');
  await expect(page.locator('body')).toHaveClass(/editor/); // скрипт готов принимать текст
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

const label = (page: Page) => page.locator('#scene');

test('галочка включается, когда печатают, и выключается, когда всё стёрли', async ({ page }) => {
  await page.goto('/s/sakura/');
  await expect(page.locator('#showText')).not.toBeChecked();
  await page.fill('#text', 'Катя');
  await expect(page.locator('#showText')).toBeChecked();
  await page.fill('#text', '');
  await expect(page.locator('#showText')).not.toBeChecked();
  await expect(label(page)).toHaveAttribute('aria-label', alone);
});

test('галочка при пустом поле показывает текст по умолчанию, он попадает в код', async ({ page }) => {
  await page.goto('/s/sakura/');
  await page.check('#showText');
  await expect(page.locator('#text')).toHaveValue(uk.greeting.sakura);
  await expect(label(page)).toHaveAttribute('aria-label', `${alone}. ${uk.greeting.sakura}`);
  await page.click('#codeBtn');
  await expect(page.locator('#call')).toHaveValue(`sakura({ text: "${uk.greeting.sakura}" })`);
});

test('снятая галочка убирает текст с картинки и из ссылки, но не из поля', async ({ page }) => {
  await page.goto('/s/sakura/');
  await page.fill('#text', 'Катя');
  await page.uncheck('#showText');
  await expect(label(page)).toHaveAttribute('aria-label', alone);
  await expect(page.locator('#text')).toHaveValue('Катя');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.click('#share');
  const r = decodeCard(new URL(await page.inputValue('#link')).hash, specs);
  expect(r?.ok && r.call.params.text).toBe('');
  await page.reload();
  await expect(page.locator('#text')).toHaveValue('Катя');
  await expect(page.locator('#showText')).not.toBeChecked();
  await page.check('#showText');
  await expect(label(page)).toHaveAttribute('aria-label', `${alone}. Катя`);
});

test('текст по умолчанию у каждой открытки и языка свой, написанный переходит как есть', async ({ page }) => {
  await page.goto('/s/sakura/');
  await page.check('#showText');
  await page.click('#next');
  await expect(page.locator('#showText')).toBeChecked();
  await expect(page.locator('#text')).toHaveValue(uk.greeting.seasons);
  await page.click('#lang summary');
  await page.click('#lang a[hreflang=ru]');
  await expect(page.locator('#text')).toHaveValue(ru.greeting.seasons);
  await page.fill('#text', 'Катя');
  await page.click('#next');
  await expect(page.locator('#text')).toHaveValue('Катя');
});
