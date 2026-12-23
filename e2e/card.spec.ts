import { expect, test, type Page } from '@playwright/test';
import { encodeCard } from '../src/card/link';

const card = (text: string, extra = {}) => '/s/tree/' + encodeCard({ scene: 'tree', params: { text, ...extra } });
/** Пустой холст сжимается в несколько килобайт, живая сцена — нет. */
const painted = async (page: Page) => (await page.locator('#scene').screenshot()).length > 25_000;

test('поле и код — две формы одной открытки', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.fill('#text', 'Катя, ура!');
  await page.click('#codeBtn');
  await expect(page.locator('#call')).toHaveValue('tree({ text: "Катя, ура!" })');
  await page.fill('#call', 'tree({ text: "Олег" })');
  await expect(page.locator('#text')).toHaveValue('Олег');
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Олег/);
  await page.fill('#call', 'tree({');
  await expect(page.locator('#callError')).not.toBeEmpty();
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Олег/);
  await expect(page.locator('#source')).toContainText('A Christmas tree made of characters');
  await expect.poll(() => painted(page)).toBe(true);
});

test('вид переключается и попадает в код', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.click('[data-look=dots]');
  await expect(page.locator('[data-look=dots]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#codeBtn');
  await expect(page.locator('#call')).toHaveValue('tree({ text: "", look: "dots" })');
});

test('поделиться: ссылка без языка, открывается с тем же текстом', async ({ page, context }) => {
  await page.goto('/ru/s/tree/');
  await page.evaluate(() => {
    (window as any).copied = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (s: string) => { (window as any).copied = s; } } });
  });
  await page.fill('#text', 'С Новым годом, Катя!');
  await page.click('[data-look=blocks]');
  await page.click('#share');
  await expect(page.locator('#status')).not.toBeEmpty();
  const url: string = await page.evaluate(() => (window as any).copied);
  expect(new URL(url).pathname).toBe('/s/tree/');
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.locator('#scene')).toHaveAttribute('aria-label', /С Новым годом, Катя!/);
});

test('поделиться без доступа к буферу показывает ссылку', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.click('#share');
  await expect(page.locator('#link')).toBeVisible();
  await expect(page.locator('#link')).toHaveValue(/\/s\/tree\/#c=1\./);
});

test('открытка: сначала только сцена, кнопки по касанию', async ({ page }) => {
  await page.goto(card('Катя'));
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
  await expect(page.locator('#makeYours')).toBeHidden();
  await page.locator('#stage').click();
  await expect(page.locator('#makeYours')).toBeVisible();
  await expect(page.locator('#makeYours')).toHaveCSS('background-color', 'rgb(242, 201, 76)');
  await expect(page.locator('#codeBtn')).toBeVisible();
  await expect(page.locator('#text')).toBeHidden();
  await page.click('#makeYours');
  await expect(page.locator('#text')).toHaveValue('');
  expect(new URL(page.url()).hash).toBe('');
});

test('в открытке видно и можно менять её код', async ({ page }) => {
  await page.goto(card('Катя'));
  await page.locator('#stage').click();
  await page.click('#codeBtn');
  await expect(page.locator('#call')).toHaveValue('tree({ text: "Катя" })');
  await page.fill('#call', 'tree({ text: "Олег" })');
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Олег/);
});

test('новая открытка в той же вкладке открывается', async ({ page }) => {
  await page.goto(card('Катя'));
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
  await page.goto(card('Олег'));
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Олег/);
});

test('смена языка сохраняет открытку и выбор', async ({ page }) => {
  await page.goto(card('Катя'));
  await page.locator('#stage').click();
  await page.click('#lang summary');
  await page.click('#lang a[hreflang=fr]');
  await expect(page).toHaveURL(/\/fr\/s\/tree\/#c=1\./);
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
  expect(await page.evaluate(() => localStorage.getItem('aic-lang'))).toBe('fr');
});

test('смена языка не теряет набранный текст', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.fill('#text', 'Катя');
  await page.click('#lang summary');
  await page.click('#lang a[hreflang=en]');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/:\d+\/s\/tree\/$/);
  await expect(page.locator('#text')).toHaveValue('Катя');
});

test.describe('получатель из Германии', () => {
  test.use({ locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  test('видит немецкий интерфейс и тот же текст', async ({ page }) => {
    await page.goto(card('Катя'));
    await expect(page).toHaveURL(/\/de\/s\/tree\/#c=1\./);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
  });
});

test('битая ссылка — обычная ёлка с пояснением', async ({ page }) => {
  await page.goto('/s/tree/#c=1.AAAA');
  await expect(page.locator('#status')).not.toBeEmpty();
  await expect(page.locator('#text')).toBeVisible();
  await expect.poll(() => painted(page)).toBe(true);
});

test('разметка в тексте остаётся текстом', async ({ page }) => {
  await page.goto(card('<img src=x onerror=alert(1)>'));
  await page.locator('#stage').click();
  await page.click('#codeBtn');
  await expect(page.locator('#call')).toHaveValue(/<img src=x/);
  await expect(page.locator('img[src=x]')).toHaveCount(0);
});

test('эмодзи убираем и говорим об этом', async ({ page }) => {
  await page.goto('/s/tree/');
  await page.fill('#text', 'Ура 🎄');
  await expect(page.locator('#hint')).toHaveClass(/on/);
  await expect(page.locator('#text')).toHaveValue('Ура ');
});

test('сцена возвращается после потери WebGL', async ({ page }) => {
  await page.goto('/s/tree/');
  await expect.poll(() => painted(page)).toBe(true);
  await page.click('#pause');
  await page.evaluate(async () => {
    const x = (document.getElementById('scene') as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    x.loseContext();
    await new Promise((r) => setTimeout(r, 300));
    x.restoreContext();
  });
  await expect.poll(() => painted(page)).toBe(true);
});

test('без WebGL2 — картинка и текст', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...a: any[]) {
      return id === 'webgl2' ? null : (real as any).call(this, id, ...a);
    } as any;
  });
  await page.goto(card('Катя, привет'));
  await expect(page.locator('#poster')).toBeVisible();
  await expect(page.locator('#plain')).toHaveText('Катя, привет');
});

test.describe('меньше движения', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('готовый кадр и кнопка запуска', async ({ page }) => {
    await page.goto(card('Катя'));
    await expect(page.locator('#play')).toBeVisible();
    await expect.poll(() => painted(page)).toBe(true);
    await page.click('#play');
    await expect(page.locator('#play')).toBeHidden();
  });
});

test('ничего не вылезает за экран', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/ru/s/tree/');
    await page.click('#codeBtn');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect((await page.locator('#scene').boundingBox())!.height).toBeGreaterThan(110);
    await expect(page.locator('#share')).toBeInViewport();
    const count = (await page.locator('#count').boundingBox())!;
    expect(count.x + count.width).toBeLessThanOrEqual(width - 8);
    if (width === 390) {
      const y = async (id: string) => (await page.locator(id).boundingBox())!.y;
      expect(await y('#again')).toBe(await y('#share'));
    }
  }
});

test.describe('язык по умолчанию', () => {
  test.describe('язык браузера нам незнаком', () => {
    test.use({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
    test('открывается английский, адрес не меняется', async ({ page }) => {
      await page.goto(card('Катя'));
      await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page).toHaveURL(/:\d+\/s\/tree\/#c=1\./);
    });
  });
  test('зрителю из Украины — украинский, но выбранный английский запоминается', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/uk\/$/);
    await page.click('#lang summary');
    await page.click('#lang a[hreflang=en]');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.goto('/s/tree/');
    await expect(page.locator('#scene')).toHaveAttribute('aria-label', /./);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
  test('прежняя ссылка /en/ переводит на адрес без языка, открытка и английский остаются', async ({ page }) => {
    await page.goto('/en' + card('Катя'));
    await expect(page).toHaveURL(/:\d+\/s\/tree\/#c=1\./);
    await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.goto('/en/');
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
