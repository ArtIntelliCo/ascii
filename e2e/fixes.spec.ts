import { expect, test, type Page } from '@playwright/test';
import { decodeCard, encodeCard } from '../src/card/link';

const specs = { tree: { text: { type: 'text', max: 120 }, look: { type: 'choice', options: ['original', 'dots', 'blocks', 'binary', 'letters'], default: 'original' } } } as const;
const card = (text: string) => '/s/tree/' + encodeCard({ scene: 'tree', params: { text } });
const sharedText = async (page: Page) => {
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.click('#share');
  const r = decodeCard(new URL(await page.inputValue('#link')).hash, specs);
  return r?.ok ? r.call.params.text : r;
};

test('ушли и вернулись «Назад»: поле и ссылка совпадают', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.fill('#text', 'Катя');
  await page.goto('/robots.txt');
  await page.goBack();
  await expect(page.locator('#text')).toHaveValue('Катя');
  expect(await sharedText(page)).toBe('Катя');
  await page.reload();
  await expect(page.locator('#text')).toHaveValue('Катя');
});

test('«сделать свою» открывает пустое поле, даже если был черновик', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.fill('#text', 'Старое');
  await page.goto(card('Катя'));
  await page.locator('#stage').click();
  await page.click('#makeYours');
  await expect(page.locator('#text')).toBeVisible();
  await expect(page.locator('#text')).toHaveValue('');
});

test('картинка меняется, пока слово ещё набирается (Android)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'составной ввод доступен только через CDP');
  await page.goto('/s/tree/');
  await page.focus('#text');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'Катя', selectionStart: 4, selectionEnd: 4 });
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
  await expect(page.locator('#count')).toHaveText('4/120');
});

test('правка в середине полного текста не переставляет буквы', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.fill('#text', 'я'.repeat(120));
  await page.locator('#text').evaluate((t: HTMLTextAreaElement) => { t.focus(); t.setSelectionRange(5, 5); });
  await page.keyboard.type('abc');
  await expect(page.locator('#text')).toHaveValue('я'.repeat(5) + 'abc' + 'я'.repeat(112));
});

test('пока скрипт грузится, получатель не видит редактор', async ({ page }) => {
  await page.route('**/_astro/*.js', async (r) => { await new Promise((f) => setTimeout(f, 1500)); await r.continue(); });
  await page.goto(card('Катя'), { waitUntil: 'commit' });
  await page.waitForSelector('#share', { state: 'attached' });
  await page.waitForTimeout(400);
  for (const id of ['#text', '#share', '#makeYours']) expect(await page.locator(id).isVisible()).toBe(false);
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/, { timeout: 15_000 }); // переход на /uk/ грузит скрипты дважды
});

test.describe('телефон на боку', () => {
  test.use({ viewport: { width: 844, height: 390 }, contextOptions: { reducedMotion: 'reduce' } });
  test('шапка и кнопка запуска не закрывают поздравление', async ({ page }) => {
    await page.goto(card('Ж'.repeat(120)));
    await expect(page.locator('#play')).toBeVisible();
    const box = async (id: string) => (await page.locator(id).boundingBox())!;
    const stage = await box('#stage'), lang = await box('#lang'), play = await box('#play');
    expect(lang.y + lang.height).toBeLessThanOrEqual(stage.y);
    expect(play.y + play.height).toBeLessThanOrEqual(stage.y + stage.height * 0.5);
  });
});

test('поворот посреди анимации: холст подстраивается', async ({ page }) => {
  await page.goto(card('Катя'));
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => page.evaluate(() => {
    const c = document.getElementById('scene') as HTMLCanvasElement;
    return Math.abs(c.width / c.height - c.clientWidth / c.clientHeight) < 0.02 && c.clientWidth > 800;
  })).toBe(true);
});
