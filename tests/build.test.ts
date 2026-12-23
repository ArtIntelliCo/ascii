import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { localePath, locales } from '../src/i18n';
import { scenes } from '../src/scenes';

const names = Object.keys(scenes);
const paths = ['/', ...names.map((n) => `/s/${n}/`)];
const pages = locales.flatMap((l) => paths.map((p) => [l, p] as const));
const html = (l: (typeof locales)[number], p: string) => readFileSync(`dist${localePath(l, p)}index.html`, 'utf8');

beforeAll(() => { execSync('npx astro build', { stdio: 'pipe' }); });

test.each(pages)('%s %s: язык, адреса и превью', (l, p) => {
  const page = html(l, p);
  expect(page).toContain(`<html lang="${l}"`);
  expect(page).toContain(`<link rel="canonical" href="https://ascii.artintellico.com${localePath(l, p)}"`);
  for (const other of locales)
    expect(page).toContain(`hreflang="${other}" href="https://ascii.artintellico.com${localePath(other, p)}"`);
  expect(page).toContain('hreflang="x-default"');
  const og = /property="og:image" content="https:\/\/ascii\.artintellico\.com([^"]+)"/.exec(page)![1]!;
  expect(existsSync(`dist${og}`)).toBe(true);
  expect(statSync(`dist${og}`).size).toBeLessThan(300_000);
});

test('домен и запасной кадр на месте', () => {
  expect(readFileSync('dist/CNAME', 'utf8').trim()).toBe('ascii.artintellico.com');
  for (const n of names) {
    expect(existsSync(`dist/posters/${n}.jpg`)).toBe(true);
    expect(statSync(`dist/thumbs/${n}.jpg`).size).toBeLessThan(120_000);
  }
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain('Allow: /');
});

test('без языка в адресе — английский; прежние адреса /en/ открываются и ведут поисковик на основной', () => {
  for (const p of ['/', '/s/santa/']) {
    expect(readFileSync(`dist${p}index.html`, 'utf8')).toContain('<html lang="en"');
    expect(readFileSync(`dist/uk${p}index.html`, 'utf8')).toContain('<html lang="uk"');
    const old = readFileSync(`dist/en${p}index.html`, 'utf8');
    expect(old).toContain('<html lang="en"');
    expect(old).toContain(`<link rel="canonical" href="https://ascii.artintellico.com${p}"`);
  }
});
