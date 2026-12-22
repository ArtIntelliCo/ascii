import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { localePath, locales } from '../src/i18n';

const paths = ['/', '/s/tree/'];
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
  expect(existsSync('dist/posters/tree.jpg')).toBe(true);
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain('Allow: /');
});
