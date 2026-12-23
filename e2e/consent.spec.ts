import { expect, test, type Page } from '@playwright/test';
import { encodeCard } from '../src/card/link';

// Аналитика включается только на настоящем домене: подставляем под него собранный сайт, а Google не пускаем.
const SITE = 'https://ascii.artintellico.com';
const card = encodeCard({ scene: 'heart', params: { text: 'Катя' } });
const open = async (page: Page) => {
  const google: string[] = [];
  await page.context().route(`${SITE}/**`, async (r) => {
    const u = new URL(r.request().url());
    const got = await page.request.get(`http://localhost:4399${u.pathname}`);
    await r.fulfill({ status: got.status(), contentType: got.headers()['content-type'], body: await got.body() });
  });
  await page.context().route(/google/, (r) => { google.push(r.request().url()); return r.fulfill({ contentType: 'text/javascript', body: '' }); });
  return google;
};
const sent = (page: Page) => page.evaluate(() => JSON.stringify(((window as never as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((a) => Array.from(a))));
const choice = async (page: Page) => (await page.context().cookies(SITE)).find((c) => c.name === 'aic-consent');

test('без ответа и после отказа Google не загружается', async ({ page }) => {
  const google = await open(page);
  await page.goto(`${SITE}/ru/s/heart/`);
  await expect(page.locator('#consent')).toBeVisible();
  await page.waitForTimeout(500);
  expect(google).toEqual([]);
  await page.click('#consentNo');
  await expect(page.locator('#consent')).toBeHidden();
  expect(await choice(page)).toMatchObject({ value: 'denied', domain: '.artintellico.com' });
  await page.goto(`${SITE}/ru/`);
  await page.waitForTimeout(500);
  await expect(page.locator('#consent')).toBeHidden();
  expect(google).toEqual([]);
});

test('после согласия GA включается, но текста открытки не видит', async ({ page }) => {
  const google = await open(page);
  await page.goto(`${SITE}/ru/s/heart/${card}`);
  await page.locator('#stage').click();
  await page.click('#consentYes');
  await expect(page.locator('#consent')).toBeHidden();
  await expect.poll(() => google.length).toBe(1);
  expect(google[0]).toContain('id=G-95TDQTL9WL');
  const log = await sent(page);
  expect(log).toContain(`"page_location":"${SITE}/ru/s/heart/"`);
  expect(log).not.toContain('#c=');
  expect(log).toContain('"ad_storage":"denied"');
  await page.goto(`${SITE}/ru/`); // на следующей странице не спрашиваем
  await expect.poll(() => google.length).toBe(2);
  await expect(page.locator('#consent')).toBeHidden();
});

test('согласие можно отозвать: счётчик и его cookie убираются', async ({ page }) => {
  const google = await open(page);
  await page.context().addCookies(['aic-consent', '_ga', '_ga_95TDQTL9WL'].map((name) => ({ name, value: name === 'aic-consent' ? 'granted' : 'x', domain: '.artintellico.com', path: '/' })));
  await page.goto(`${SITE}/ru/s/heart/`);
  await expect.poll(() => google.length).toBe(1);
  await page.click('#cookies');
  await page.click('#consentNo');
  expect((await page.context().cookies(SITE)).map((c) => c.name)).toEqual(['aic-consent']);
  expect(await page.evaluate(() => (window as never as Record<string, unknown>)['ga-disable-G-95TDQTL9WL'])).toBe(true);
  await page.reload();
  await page.waitForTimeout(500);
  expect(google).toHaveLength(1);
});

test('открытку сначала показываем, потом спрашиваем; вопрос не закрывает надпись и кнопки', async ({ page }) => {
  await open(page);
  await page.goto(`${SITE}/ru/s/heart/${card}`);
  await expect(page.locator('#scene')).toHaveAttribute('aria-label', /Катя/);
  await expect(page.locator('#consent')).toBeHidden();
  await page.locator('#stage').click();
  await expect(page.locator('#consent')).toBeVisible();
  const ask = (await page.locator('#consent').boundingBox())!, stage = (await page.locator('#stage').boundingBox())!;
  expect(ask.y + ask.height).toBeLessThan(stage.y + stage.height * 0.45);
  const [yes, no] = [(await page.locator('#consentYes').boundingBox())!, (await page.locator('#consentNo').boundingBox())!];
  expect(yes.height).toBeGreaterThanOrEqual(44); expect(no.height).toBe(yes.height);
});

test('не на своём домене ни вопроса, ни счётчика', async ({ page }) => {
  const google = await open(page);
  await page.goto('/ru/s/heart/');
  await page.waitForTimeout(500);
  await expect(page.locator('#consent')).toBeHidden();
  await expect(page.locator('#cookies')).toBeHidden();
  expect(google).toEqual([]);
});
