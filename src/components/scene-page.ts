import { formatCall, parseCall, type Call, type CallErrorCode, type ParamSpec, type Value } from '../card/call';
import { decodeCard, encodeCard } from '../card/link';
import { cleanText, graphemes, MAX_TEXT } from '../card/text';
import { Player } from '../engine/player';
import { Renderer } from '../engine/renderer';
import { localePath, STORAGE_KEY, type Locale } from '../i18n/locales';
import { scenes, specs } from '../scenes';
import { fontReady, local, session, switchLocale } from './browser';
import { askConsent } from './consent';

interface PageData {
  scene: string; greeting: string; alt: string; errors: Record<CallErrorCode, string>;
  badLink: string; copied: string; copyLink: string; pause: string; play: string;
}
const DRAFT = 'aic-draft', CODE_OPEN = 'aic-code', WORDS = 'aic-words', BY_DEFAULT = 'aic-default';
/** Допустимое значение параметра — так, как его пишут в коде. */
const allowed = (p: ParamSpec) => (p.type === 'text' ? '"…"' : p.type === 'int' ? `${p.min}–${p.max}` : p.options.map((o) => `"${o}"`).join(' | '));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
function start(): void {
  const page = JSON.parse($('page').textContent!) as PageData;
  const def = scenes[page.scene]!;
  const canvas = $<HTMLCanvasElement>('scene'), stage = $('stage');
  const text = $<HTMLTextAreaElement>('text'), callBox = $<HTMLTextAreaElement>('call'), link = $<HTMLInputElement>('link'), showText = $<HTMLInputElement>('showText');

  const opened = decodeCard(location.hash, specs);
  const isCard = opened?.ok === true && opened.call.scene === page.scene;
  const draft = opened ? null : parseCall(session.get(DRAFT) ?? '', specs);
  /** Та же открытка с другой сценой: переносим всё, что новая сцена умеет. */
  const inScene = (from: Call, scene: string): Call =>
    ({ scene, params: Object.fromEntries(Object.entries(from.params).filter(([k]) => k in specs[scene]!)) });
  let call: Call = isCard ? opened.call : draft?.ok ? inScene(draft.call, page.scene) : { scene: page.scene, params: { text: '' } };

  // Текст по умолчанию у каждой открытки и языка свой.
  if (!isCard && draft?.ok && session.get(BY_DEFAULT)) call = { ...call, params: { ...call.params, text: page.greeting } };
  /** Что написано в поле. Галочка снята — на картинке текста нет, а здесь он ждёт. */
  let written = String(call.params.text ?? '') || (isCard ? '' : session.get(WORDS) ?? '');

  document.documentElement.classList.remove('booting');
  askConsent();
  document.body.classList.add(isCard ? 'card' : 'editor');
  const reveal = () => document.body.classList.add('revealed');
  if (!isCard) reveal();
  let hush: ReturnType<typeof setTimeout>;
  const say = (words: string) => {
    $('status').textContent = words;
    clearTimeout(hush);
    hush = setTimeout(() => { $('status').textContent = ''; }, 7000);
  };
  if (opened && !isCard) say(page.badLink);

  // ---------- сцена
  const renderer = Renderer.create(canvas, () => player?.redraw());
  const player = renderer && new Player(renderer, {
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onIntroEnd: reveal,
  });
  // Что в поле, то и на картинке; пустое поле — картинка без надписи.
  const greeting = () => String(call.params.text ?? '').trim();
  const describe = () => canvas.setAttribute('aria-label', [page.alt, greeting()].filter(Boolean).join('. '));
  const syncPlayButtons = () => {
    if (!player) return;
    $('play').hidden = !player.paused;
    const label = player.paused ? page.play : page.pause;
    $('pause').textContent = player.paused ? '▶\uFE0E' : '❚❚';
    $('pause').title = label;
    $('pause').setAttribute('aria-label', label);
  };
  let shows = 0;
  const show = async (first: boolean) => {
    const words = greeting();
    describe();
    if (!player) { $('plain').textContent = words; return; }
    const turn = ++shows;
    await fontReady(words + '@#░●');
    if (turn !== shows) return; // пока ждали, текст снова изменился
    player.load(def, { ...call.params, text: words }, { keepTime: !first });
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
  const candles = document.getElementById('candles') as HTMLInputElement | null;
  const defaultOf = (name: string) => { const p = specs[page.scene]![name]; return p && 'default' in p ? p.default : ''; };
  const syncFields = (from?: HTMLElement) => {
    const words = String(call.params.text ?? '');
    if (words) written = words;
    if (from !== text) text.value = written;
    showText.checked = greeting() !== '';
    text.classList.toggle('off', !showText.checked);
    if (from !== callBox) { callBox.value = formatCall(call); $('callError').textContent = ''; }
    $('count').textContent = `${graphemes(written).length}/${MAX_TEXT}`;
    link.hidden = true;
    for (const b of document.querySelectorAll<HTMLElement>('[data-look]'))
      b.setAttribute('aria-pressed', String(b.dataset.look === (call.params.look ?? 'original')));
    for (const b of document.querySelectorAll<HTMLElement>('[data-color]'))
      b.setAttribute('aria-pressed', String(b.dataset.color === (call.params.color ?? defaultOf('color'))));
    if (candles && from !== candles) candles.value = String(call.params.candles ?? defaultOf('candles'));
  };
  const pageOf = (scene: string) => localePath(document.documentElement.lang as Locale, `/s/${scene}/`);
  const setParam = (name: string, value: Value) => change({ ...call, params: { ...call.params, [name]: value } });
  let wait: ReturnType<typeof setTimeout>;
  const change = (next: Call, from?: HTMLElement) => {
    call = next;
    $('status').textContent = '';
    syncFields(from);
    if (!isCard) { // переживёт перезагрузку, «Назад» и смену языка
      session.set(DRAFT, formatCall(call));
      session.set(WORDS, written);
      if (greeting() === page.greeting) session.set(BY_DEFAULT, '1'); else session.remove(BY_DEFAULT);
    }
    clearTimeout(wait);
    describe();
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
    written = clean.text;
    change({ ...call, params: { ...call.params, text: clean.text } }, text);
  };
  showText.addEventListener('change', () => setParam('text', showText.checked ? written.trim() || page.greeting : ''));
  text.addEventListener('compositionstart', () => { composing = true; });
  text.addEventListener('compositionend', () => { composing = false; onText(); });
  text.addEventListener('input', onText);
  for (const b of document.querySelectorAll<HTMLElement>('[data-look]'))
    b.addEventListener('click', () => setParam('look', b.dataset.look!));
  for (const b of document.querySelectorAll<HTMLElement>('[data-color]'))
    b.addEventListener('click', () => setParam('color', b.dataset.color!));
  candles?.addEventListener('input', () => {
    const n = Math.round(Number(candles.value));
    if (candles.value && n >= 1) change({ ...call, params: { ...call.params, candles: Math.min(100, n) } }, candles);
  });
  candles?.addEventListener('blur', () => syncFields());
  callBox.addEventListener('input', () => {
    const r = parseCall(callBox.value, specs);
    if (!r.ok) {
      const params = specs[/^\s*(\w+)/.exec(callBox.value)?.[1] ?? ''] ?? specs[page.scene]!;
      const list = r.code === 'unknown-scene' ? Object.keys(specs).join(', ')
        : r.code === 'unknown-param' ? Object.keys(params).join(', ')
        : Object.entries(params).map(([k, p]) => `${k}: ${allowed(p)}`).join(', ');
      $('callError').textContent = page.errors[r.code].replace('{list}', list);
      return;
    }
    $('callError').textContent = '';
    if (r.call.scene === page.scene) return change(r.call, callBox);
    // Написали другую сцену: открываем её страницу, код остаётся открытым.
    session.set(CODE_OPEN, '1');
    if (!isCard) {
      session.set(DRAFT, formatCall(r.call));
      if (r.call.params.text !== page.greeting) session.remove(BY_DEFAULT);
    }
    location.assign(pageOf(r.call.scene) + (isCard ? encodeCard(r.call) : ''));
  });

  // Лента открыток на телефоне: текущая — посередине.
  const cards = $('cards'), current = cards.querySelector<HTMLElement>('[aria-current]');
  if (current) cards.scrollLeft = current.offsetLeft - (cards.clientWidth - current.offsetWidth) / 2;

  // ---------- кнопки
  stage.addEventListener('click', (e) => {
    const box = stage.getBoundingClientRect();
    player?.tap(e.clientX - box.left, e.clientY - box.top);
    reveal();
  });
  const showCode = (open: boolean) => {
    $('code').hidden = !open;
    document.body.classList.toggle('with-code', open);
    $('codeBtn').setAttribute('aria-expanded', String(open));
  };
  $('codeBtn').addEventListener('click', () => showCode($('code').hidden === true));
  if (session.get(CODE_OPEN)) { session.remove(CODE_OPEN); showCode(true); reveal(); }
  $('play').addEventListener('click', (e) => { e.stopPropagation(); player?.play(); syncPlayButtons(); });
  $('pause').addEventListener('click', () => { if (player?.paused) player.play(); else player?.pause(); syncPlayButtons(); });
  $('again').addEventListener('click', () => { player?.restart(); syncPlayButtons(); });

  // Телефон: «Настроить» прокручивает к полям, повторное нажатие возвращает к картинке.
  $('settings').addEventListener('click', () => {
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    scrollTo({ top: scrollY > 40 ? 0 : innerHeight / 2, behavior });
  });

  $('share').addEventListener('click', async () => {
    // Адрес без языка: страница сама откроется на языке получателя.
    const url = `${location.origin}/s/${call.scene}/${encodeCard(call)}`;
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    link.value = url;
    try {
      await navigator.clipboard.writeText(url);
      say(page.copied);
    } catch {
      say(page.copyLink);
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
  $('makeYours').addEventListener('click', () => [DRAFT, WORDS, BY_DEFAULT].forEach((k) => session.remove(k)));
  // Браузер сам восстанавливает поля после «Назад»: возвращаем им настоящее содержимое открытки.
  addEventListener('pageshow', () => syncFields());
  addEventListener('hashchange', () => location.reload());

  syncFields();
  syncPlayButtons();
  void show(true);
}

if (!switchLocale()) start();
