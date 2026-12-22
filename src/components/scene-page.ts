import { formatCall, parseCall, type Call, type CallErrorCode } from '../card/call';
import { decodeCard, encodeCard } from '../card/link';
import { cleanText, graphemes, MAX_TEXT } from '../card/text';
import { Player } from '../engine/player';
import { FONT, Renderer } from '../engine/renderer';
import { isLocale, localePath, pickLocale, STORAGE_KEY } from '../i18n/locales';
import { scenes, specs } from '../scenes';

interface PageData {
  scene: string; greeting: string; alt: string; errors: Record<CallErrorCode, string>;
  badLink: string; copied: string; copyLink: string; pause: string; play: string;
}
const DRAFT = 'aic-draft';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Хранилище может быть запрещено настройками браузера. */
const store = (kind: 'localStorage' | 'sessionStorage') => ({
  get(k: string) { try { return window[kind].getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { window[kind].setItem(k, v); } catch { /* запрещено */ } },
  remove(k: string) { try { window[kind].removeItem(k); } catch { /* запрещено */ } },
});
const local = store('localStorage'), session = store('sessionStorage');

/** Адрес без префикса открываем на языке зрителя. true — уходим на другую страницу. */
function switchLocale(): boolean {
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

function start(): void {
  const page = JSON.parse($('page').textContent!) as PageData;
  const def = scenes[page.scene]!;
  const canvas = $<HTMLCanvasElement>('scene'), stage = $('stage');
  const text = $<HTMLTextAreaElement>('text'), callBox = $<HTMLTextAreaElement>('call'), link = $<HTMLInputElement>('link');

  const opened = decodeCard(location.hash, specs);
  const isCard = opened?.ok === true && opened.call.scene === page.scene;
  const draft = opened ? null : parseCall(session.get(DRAFT) ?? '', specs);
  let call: Call = isCard ? opened.call : draft?.ok && draft.call.scene === page.scene ? draft.call : { scene: page.scene, params: { text: '' } };

  document.documentElement.classList.remove('booting');
  document.body.classList.add(isCard ? 'card' : 'editor');
  const reveal = () => document.body.classList.add('revealed');
  if (!isCard) reveal();
  if (opened && !isCard) $('status').textContent = page.badLink;

  // ---------- сцена
  const renderer = Renderer.create(canvas, () => player?.redraw());
  const player = renderer && new Player(renderer, {
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onIntroEnd: reveal,
  });
  const greeting = () => String(call.params.text ?? '').trim() || page.greeting;
  const syncPlayButtons = () => {
    if (!player) return;
    $('play').hidden = !player.paused;
    $('pause').textContent = player.paused ? page.play : page.pause;
  };
  /** Шрифт разбит на части по алфавитам: ждём те, что нужны этому тексту, но не дольше двух секунд. */
  const fontReady = (sample: string) =>
    Promise.race([document.fonts.load(`700 40px ${FONT}`, sample).catch(() => []), new Promise((r) => setTimeout(r, 2000))]);

  let shows = 0;
  const show = async (first: boolean) => {
    const words = greeting();
    canvas.setAttribute('aria-label', `${page.alt}. ${words}`);
    if (!player) { $('plain').textContent = words; return; }
    const turn = ++shows;
    await fontReady(words + '@#░●');
    if (turn !== shows) return; // пока ждали, текст снова изменился
    player.load(def, { ...call.params, text: words }, { keepTime: !first });
    if (!first) player.skipIntro();
    syncPlayButtons();
  };

  if (player) {
    new ResizeObserver(() => player.resize(stage.clientWidth, stage.clientHeight)).observe(stage);
    player.resize(stage.clientWidth, stage.clientHeight);
    document.addEventListener('visibilitychange', () => player.setVisible(!document.hidden));
    document.fonts.addEventListener('loadingdone', () => { renderer.resetAtlas(); player.redraw(); });
  } else {
    canvas.hidden = true;
    $('poster').hidden = $('plain').hidden = false;
    $('pause').hidden = $('again').hidden = true;
    reveal();
  }

  // ---------- поле, вид и код — разные формы одной открытки
  const syncFields = (from?: HTMLElement) => {
    const words = String(call.params.text ?? '');
    if (from !== text) text.value = words;
    if (from !== callBox) { callBox.value = formatCall(call); $('callError').textContent = ''; }
    $('count').textContent = `${graphemes(words).length}/${MAX_TEXT}`;
    link.hidden = true;
    for (const b of document.querySelectorAll<HTMLElement>('[data-look]'))
      b.setAttribute('aria-pressed', String(b.dataset.look === (call.params.look ?? 'original')));
  };
  let wait: ReturnType<typeof setTimeout>;
  const change = (next: Call, from?: HTMLElement) => {
    call = next;
    if (!isCard) session.set(DRAFT, formatCall(call)); // переживёт перезагрузку, «Назад» и смену языка
    $('status').textContent = '';
    syncFields(from);
    clearTimeout(wait);
    canvas.setAttribute('aria-label', `${page.alt}. ${greeting()}`);
    wait = setTimeout(() => void show(false), 150);
  };
  let composing = false;
  const onText = () => {
    const clean = cleanText(text.value);
    // Пока клавиатура составляет слово, поле не трогаем, но картинку уже меняем.
    if (!composing && clean.text !== text.value) {
      const at = Math.min(clean.text.length, cleanText(text.value.slice(0, text.selectionStart)).text.length);
      text.value = clean.text;
      text.setSelectionRange(at, at);
    }
    $('hint').classList.toggle('on', clean.removedEmoji);
    change({ ...call, params: { ...call.params, text: clean.text } }, text);
  };
  text.addEventListener('compositionstart', () => { composing = true; });
  text.addEventListener('compositionend', () => { composing = false; onText(); });
  text.addEventListener('input', onText);
  for (const b of document.querySelectorAll<HTMLElement>('[data-look]'))
    b.addEventListener('click', () => change({ ...call, params: { ...call.params, look: b.dataset.look! } }));
  callBox.addEventListener('input', () => {
    const r = parseCall(callBox.value, specs);
    $('callError').textContent = r.ok ? '' : page.errors[r.code];
    if (r.ok) change(r.call, callBox);
  });

  // ---------- кнопки
  stage.addEventListener('click', reveal);
  $('codeBtn').addEventListener('click', () => {
    const open = ($('code').hidden = !$('code').hidden);
    document.body.classList.toggle('with-code', !open);
    $('codeBtn').setAttribute('aria-expanded', String(!open));
  });
  $('play').addEventListener('click', (e) => { e.stopPropagation(); player?.play(); syncPlayButtons(); });
  $('pause').addEventListener('click', () => { if (player?.paused) player.play(); else player?.pause(); syncPlayButtons(); });
  $('again').addEventListener('click', () => { player?.restart(); syncPlayButtons(); });

  $('share').addEventListener('click', async () => {
    // Адрес без языка: страница сама откроется на языке получателя.
    const url = `${location.origin}/s/${call.scene}/${encodeCard(call)}`;
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    link.value = url;
    try {
      await navigator.clipboard.writeText(url);
      $('status').textContent = page.copied;
    } catch {
      $('status').textContent = page.copyLink;
      link.hidden = false;
      link.focus();
      link.select();
    }
  });

  for (const a of document.querySelectorAll<HTMLAnchorElement>('#lang a'))
    a.addEventListener('click', () => {
      local.set(STORAGE_KEY, a.hreflang);
      if (isCard) a.hash = encodeCard(call);
    });
  $('makeYours').addEventListener('click', () => session.remove(DRAFT));
  // Браузер сам восстанавливает поля после «Назад»: возвращаем им настоящее содержимое открытки.
  addEventListener('pageshow', () => syncFields());
  addEventListener('hashchange', () => location.reload());

  syncFields();
  syncPlayButtons();
  void show(true);
}

if (!switchLocale()) start();
