import { isLocale, localePath, pickLocale, STORAGE_KEY } from '../i18n/locales';
import { FONT } from '../engine/renderer';

/** Хранилище может быть запрещено настройками браузера. */
const store = (kind: 'localStorage' | 'sessionStorage') => ({
  get(k: string) { try { return window[kind].getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { window[kind].setItem(k, v); } catch { /* запрещено */ } },
  remove(k: string) { try { window[kind].removeItem(k); } catch { /* запрещено */ } },
});
export const local = store('localStorage'), session = store('sessionStorage');

/** Адрес без префикса открываем на языке зрителя. true — уходим на другую страницу. */
export function switchLocale(): boolean {
  const { pathname, search, hash } = location;
  const want = pickLocale({
    path: pathname, stored: local.get(STORAGE_KEY), languages: navigator.languages ?? [navigator.language],
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? '', bot: /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent),
  });
  if (isLocale(pathname.split('/')[1])) local.set(STORAGE_KEY, want);
  if (want === document.documentElement.lang) return false;
  location.replace(localePath(want, pathname) + search + hash);
  return true;
}

/** Шрифт разбит на части по алфавитам: ждём те, что нужны этому тексту, но не дольше двух секунд. */
export const fontReady = (sample: string): Promise<unknown> =>
  Promise.race([document.fonts.load(`700 40px ${FONT}`, sample).catch(() => []), new Promise((r) => setTimeout(r, 2000))]);
