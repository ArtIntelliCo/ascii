/** Тот же поток данных GA4, что на artintellico.com: открытки видны там по имени хоста. */
const GA = 'G-95TDQTL9WL', HOST = 'ascii.artintellico.com', DOMAIN = '.artintellico.com';
/** Ответ лежит в общей cookie домена, чтобы его мог прочитать и основной сайт. */
const NAME = 'aic-consent', HALF_YEAR = 60 * 60 * 24 * 182;

type Answer = 'granted' | 'denied';
const setCookie = (name: string, value: string, age: number) => {
  document.cookie = `${name}=${value}; domain=${DOMAIN}; path=/; max-age=${age}; SameSite=Lax; Secure`;
};
const answer = () => new RegExp(`(?:^|; )${NAME}=(granted|denied)(?:;|$)`).exec(document.cookie)?.[1] as Answer | undefined;
const global = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] };

let loaded = false;
function load(): void {
  global[`ga-disable-${GA}`] = false;
  if (loaded) return;
  loaded = true;
  const queue = (global.dataLayer ??= []);
  // gtag.js понимает только объект arguments, массив он пропускает.
  function gtag(..._: unknown[]): void { queue.push(arguments); }
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());
  gtag('config', GA, {
    page_location: location.origin + location.pathname + location.search, // без #: там текст открытки
    allow_google_signals: false, allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA}`;
  document.head.append(script);
}

function unload(): void {
  global[`ga-disable-${GA}`] = true;
  for (const name of ['_ga', `_ga_${GA.slice(2)}`]) setCookie(name, '', 0);
}

/** До согласия с Google ничего не загружается. Спрашиваем только на настоящем домене. */
export function askConsent(): void {
  if (location.hostname !== HOST) return;
  const box = document.getElementById('consent')!, again = document.getElementById('cookies')!;
  const choose = (value: Answer) => {
    setCookie(NAME, value, HALF_YEAR);
    box.hidden = true;
    if (value === 'granted') load(); else unload();
  };
  document.getElementById('consentYes')!.addEventListener('click', () => choose('granted'));
  document.getElementById('consentNo')!.addEventListener('click', () => choose('denied'));
  again.hidden = false;
  again.addEventListener('click', () => { box.hidden = false; document.getElementById('consentYes')!.focus(); });
  const was = answer();
  if (was === 'granted') load();
  box.hidden = was !== undefined;
}
