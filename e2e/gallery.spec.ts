import { expect, test } from '@playwright/test';
import { encodeCard } from '../src/card/link';

const names = ['tree', 'santa', 'flower', 'aurora', 'fireworks', 'heart', 'cake', 'globe', 'balloons', 'space', 'rain', 'cat', 'sakura', 'seasons', 'whale', 'train'];

test('галерея: все сцены, оживает одна, каждая открывается', async ({ page }) => {
  await page.goto('/ru/');
  await expect(page.locator('.tile')).toHaveCount(names.length);
  for (const n of names) await expect(page.locator(`.tile[href="/ru/s/${n}/"] img`)).toHaveAttribute('src', `/thumbs/${n}.jpg`);
  await page.locator('.tile[data-scene=heart]').scrollIntoViewIfNeeded();
  await page.locator('.tile[data-scene=heart]').hover();
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('.tile[data-scene=heart] canvas')).toHaveCount(1);
  await page.locator('.tile[data-scene=heart]').click();
  await expect(page).toHaveURL(/\/ru\/s\/heart\/$/);
  await page.click('#home');
  await expect(page).toHaveURL(/\/ru\/$/);
});

test.describe('галерея на телефоне', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('оживает карточка у середины экрана, ширина не вылезает', async ({ page }) => {
    await page.goto('/ru/');
    await expect(page.locator('.tile canvas')).toHaveCount(1);
    await page.evaluate(() => document.querySelector('.tile[data-scene=globe]')!.scrollIntoView({ block: 'center' }));
    await expect.poll(() => page.evaluate(() => {
      const r = document.querySelector('.tile canvas')!.getBoundingClientRect();
      return r.top < innerHeight / 2 && r.bottom > innerHeight / 2;
    })).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('галерея: меньше движения', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('только неподвижные кадры', async ({ page }) => {
    await page.goto('/ru/');
    await page.locator('.tile').first().hover();
    await page.waitForTimeout(400);
    await expect(page.locator('canvas')).toHaveCount(0);
  });
});

test('старая ссылка на главную с открыткой открывает её', async ({ page }) => {
  await page.goto('/ru/' + encodeCard({ scene: 'heart', params: { text: 'Катя' } }));
  await expect(page).toHaveURL(/\/s\/heart\/#c=1\./);
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
});

test('«Ещё одну» меняет сцену и сохраняет текст и вид', async ({ page }) => {
  await page.goto('/ru/s/tree/');
  await page.fill('#text', 'Катя');
  await page.click('[data-look=dots]');
  await page.click('#next');
  await expect(page).toHaveURL(/\/ru\/s\/santa\/$/);
  await expect(page.locator('#text')).toHaveValue('Катя');
  await expect(page.locator('[data-look=dots]')).toHaveAttribute('aria-pressed', 'true');
});

test('после последней сцены «Ещё одну» ведёт к первой', async ({ page }) => {
  await page.goto('/ru/s/train/');
  await page.click('#next');
  await expect(page).toHaveURL(/\/ru\/s\/tree\/$/);
});

test('цвет попадает в код', async ({ page }) => {
  await page.goto('/ru/s/flower/');
  await expect(page.locator('[data-color=pink]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-color=violet]');
  await expect(page.locator('[data-color=violet]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#codeBtn');
  await expect(page.locator('#call')).toHaveValue('flower({ text: "", color: "violet" })');
  await page.fill('#call', 'flower({ color: "blue" })');
  await expect(page.locator('[data-color=blue]')).toHaveAttribute('aria-pressed', 'true');
});

test('число свечей: только от 1 до 100', async ({ page }) => {
  await page.goto('/ru/s/cake/');
  await expect(page.locator('#candles')).toHaveValue('7');
  await page.click('#codeBtn');
  await page.fill('#candles', '30');
  await expect(page.locator('#call')).toHaveValue('cake({ text: "", candles: 30 })');
  await page.fill('#candles', '500');
  await page.locator('#candles').blur();
  await expect(page.locator('#candles')).toHaveValue('100');
  await expect(page.locator('#call')).toHaveValue('cake({ text: "", candles: 100 })');
});

test('у ёлки нет цвета и свечей', async ({ page }) => {
  await page.goto('/ru/s/tree/');
  await expect(page.locator('[data-color], #candles')).toHaveCount(0);
});

test('другая сцена в коде открывает её страницу, код остаётся открытым', async ({ page }) => {
  await page.goto('/ru/s/tree/');
  await page.click('#codeBtn');
  await page.fill('#call', 'heart({ text: "Катя" })');
  await expect(page).toHaveURL(/\/ru\/s\/heart\/$/);
  await expect(page.locator('#call')).toHaveValue('heart({ text: "Катя" })');
  await expect(page.locator('#call')).toBeVisible();
  await expect(page.locator('#text')).toHaveValue('Катя');
});

test('ошибка в коде называет допустимые значения', async ({ page }) => {
  await page.goto('/ru/s/cake/');
  await page.click('#codeBtn');
  await page.fill('#call', 'cake({ candles: 500 })');
  await expect(page.locator('#callError')).toContainText('candles: 1–100');
  await page.fill('#call', 'pie({})');
  await expect(page.locator('#callError')).toContainText('cake');
});

for (const n of names)
  test(`открытка ${n} открывается у получателя`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/s/${n}/` + encodeCard({ scene: n, params: { text: 'Катя' } }));
    await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
    await page.locator('#stage').click();
    await expect(page.locator('#makeYours')).toBeVisible();
    await expect(page.locator('#all')).toBeVisible();
    await expect.poll(async () => (await page.locator('#scene').screenshot()).length, { timeout: 15_000 }).toBeGreaterThan(25_000);
    expect(errors).toEqual([]);
  });

test('текст не теряется при выборе другой открытки в галерее и по «Назад»', async ({ page }) => {
  await page.goto('/ru/s/flower/');
  await page.fill('#text', 'Катя');
  await page.click('[data-color=blue]');
  await page.click('#home');
  await page.click('.tile[data-scene=cake]');
  await expect(page.locator('#text')).toHaveValue('Катя');
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/s\/flower\/$/);
  await expect(page.locator('#text')).toHaveValue('Катя');
});

for (const [width, height] of [[390, 844], [1440, 900]] as const)
  test(`в редакторе есть все открытки, текст переходит с ними: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/ru/s/heart/');
    await expect(page.locator('#cards a:not(.more):visible')).toHaveCount(width > 900 ? 8 : names.length);
    await expect(page.locator('#cards a[aria-current]')).toHaveAttribute('href', '/ru/s/heart/');
    if (width < 900) await page.click('#settings');
    await expect(page.locator('#cards a[aria-current]')).toBeInViewport({ ratio: 0.9 });
    await page.fill('#text', 'Катя');
    await page.click('[data-color=gold]');
    await page.click('#cards a[href="/ru/s/globe/"]');
    await expect(page).toHaveURL(/\/ru\/s\/globe\/$/);
    await expect(page.locator('#text')).toHaveValue('Катя');
    if (width < 900) await page.click('#settings');
    await expect(page.locator('#cards a[aria-current]')).toBeInViewport({ ratio: 0.9 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect((await page.locator('#scene').boundingBox())!.height).toBeGreaterThan(330);
  });

test('получателю открытки список не показываем', async ({ page }) => {
  await page.goto('/s/heart/' + encodeCard({ scene: 'heart', params: { text: 'Катя' } }));
  await page.locator('#stage').click();
  await expect(page.locator('#makeYours')).toBeVisible();
  await expect(page.locator('#cards')).toBeHidden();
});

test('на компьютере два ряда открыток и кнопка ко всему списку', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const n of ['tree', 'space', 'rain']) {
    await page.goto(`/ru/s/${n}/`);
    const tops = await page.locator('#cards a:not(.more):visible').evaluateAll((a) => a.map((x) => Math.round(x.getBoundingClientRect().top)));
    expect(tops).toHaveLength(8);
    expect(new Set(tops).size).toBe(2);
    await expect(page.locator('#cards a[aria-current]')).toBeVisible();
  }
  await page.fill('#text', 'Катя');
  await expect(page.locator('#cards .more')).toBeInViewport({ ratio: 1 });
  await page.click('#cards .more');
  await expect(page).toHaveURL(/\/ru\/$/);
  await expect(page.locator('.tile')).toHaveCount(names.length);
});
