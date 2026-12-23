/** Языки те же, что на artintellico.com, но без префикса в адресе здесь английский. Порядок задаёт переключатель. */
export const locales = ['en', 'de', 'fr', 'es', 'pt', 'it', 'uk', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const DEFAULT_LOCALE: Locale = 'en';
export const STORAGE_KEY = 'aic-lang';

export const localeNative: Record<Locale, string> = {
  en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español', pt: 'Português', it: 'Italiano', uk: 'Українська', ru: 'Русский',
};
export const ogLocale: Record<Locale, string> = {
  en: 'en_US', de: 'de_DE', fr: 'fr_FR', es: 'es_ES', pt: 'pt_PT', it: 'it_IT', uk: 'uk_UA', ru: 'ru_UA',
};

export const isLocale = (s: unknown): s is Locale => (locales as readonly unknown[]).includes(s);

const UA_ZONES = ['Europe/Kyiv', 'Europe/Kiev', 'Europe/Uzhgorod', 'Europe/Zaporozhye', 'Europe/Simferopol'];

/** path — адрес без языкового префикса, например /s/tree/. */
export const localePath = (locale: Locale, path: string): string => (locale === DEFAULT_LOCALE ? path : `/${locale}${path}`);

/** Язык страницы: префикс в адресе → сохранённый выбор → Украина по часовому поясу → язык браузера → английский. */
export function pickLocale(i: { path: string; stored: string | null; timeZone: string; languages: readonly string[]; bot: boolean }): Locale {
  const prefix = i.path.split('/')[1];
  if (isLocale(prefix)) return prefix;
  if (isLocale(i.stored)) return i.stored;
  if (i.bot) return DEFAULT_LOCALE;
  if (UA_ZONES.includes(i.timeZone)) return 'uk';
  return i.languages.map((l) => l.toLowerCase().split('-')[0]).find(isLocale) ?? DEFAULT_LOCALE;
}
