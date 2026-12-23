import { localePath, pickLocale, locales } from '../src/i18n/locales';
import { t } from '../src/i18n';

const base = { path: '/s/tree/', stored: null, timeZone: 'Europe/Berlin', languages: ['de-DE', 'en'], bot: false };

test('адреса', () => {
  expect(localePath('en', '/s/tree/')).toBe('/s/tree/');
  expect(localePath('uk', '/s/tree/')).toBe('/uk/s/tree/');
  expect(localePath('ru', '/s/tree/')).toBe('/ru/s/tree/');
  expect(localePath('de', '/')).toBe('/de/');
});
test('префикс в адресе важнее сохранённого', () => expect(pickLocale({ ...base, path: '/ru/s/tree/', stored: 'fr' })).toBe('ru'));
test('/s/ не путаем с языком', () => expect(pickLocale({ ...base, stored: 'fr' })).toBe('fr'));
test('неизвестный сохранённый язык игнорируем', () => expect(pickLocale({ ...base, stored: 'xx' })).toBe('de'));
test.each(['Europe/Kyiv', 'Europe/Kiev'])('первый визит из %s — украинский', (timeZone) =>
  expect(pickLocale({ ...base, timeZone, languages: ['en-US'] })).toBe('uk'));
test('первый подходящий язык браузера, иначе английский', () => {
  expect(pickLocale({ ...base, languages: ['ja', 'it-CH'] })).toBe('it');
  expect(pickLocale({ ...base, languages: ['ja'] })).toBe('en');
});
test('бота не переводим', () => expect(pickLocale({ ...base, bot: true })).toBe('en'));

const shape = (o: object, at = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? shape(v, `${at}${k}.`) : [`${at}${k}`])).sort();
test.each(locales)('словарь %s полный и без пустых строк', (l) => {
  expect(shape(t(l))).toEqual(shape(t('uk')));
  expect(JSON.stringify(t(l))).not.toContain('""');
});
