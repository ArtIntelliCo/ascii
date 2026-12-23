import { decodeCard, encodeCard } from '../card/link';
import { Player } from '../engine/player';
import { Renderer } from '../engine/renderer';
import { STORAGE_KEY } from '../i18n/locales';
import { scenes, specs } from '../scenes';
import { fontReady, local, switchLocale } from './browser';
import { askConsent } from './consent';

function start(): void {
  // Открытка, приклеенная к адресу главной, живёт на странице своей сцены.
  const opened = decodeCard(location.hash, specs);
  if (opened?.ok) {
    location.replace(document.querySelector<HTMLAnchorElement>(`.tile[data-scene=${opened.call.scene}]`)!.href + encodeCard(opened.call));
    return;
  }
  document.documentElement.classList.remove('booting');
  askConsent();
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#lang a')) a.addEventListener('click', () => local.set(STORAGE_KEY, a.hreflang));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Один холст на всю галерею: он переезжает в ту карточку, на которую смотрят.
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = Renderer.create(canvas, () => player?.redraw());
  if (!renderer) return;
  const player: Player = new Player(renderer, { reducedMotion: false });
  document.fonts.addEventListener('loadingdone', () => { renderer.resetAtlas(); player.redraw(); });

  const tiles = [...document.querySelectorAll<HTMLElement>('.tile')];
  let active: HTMLElement | null = null;
  const wake = async (tile: HTMLElement | null) => {
    if (tile === active) return;
    active = tile;
    canvas.classList.remove('on');
    player.setVisible(false);
    if (!tile) return;
    const words = tile.dataset.greeting!;
    await fontReady(words + '@#░●');
    if (tile !== active) return;
    const frame = tile.querySelector<HTMLElement>('.frame')!;
    frame.append(canvas);
    player.resize(frame.clientWidth, frame.clientHeight);
    player.load(scenes[tile.dataset.scene!]!, { text: words });
    player.setVisible(!document.hidden);
    canvas.classList.add('on');
  };

  /** Без мыши оживает карточка, которая ближе всего к середине экрана. */
  const nearest = () => {
    let best: HTMLElement | null = null, min = Infinity;
    for (const t of tiles) {
      const r = t.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const d = Math.hypot(r.top + r.height / 2 - innerHeight / 2, (r.left + r.width / 2 - innerWidth / 2) * 0.1);
      if (d < min) { min = d; best = t; }
    }
    return best;
  };
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  let wait: ReturnType<typeof setTimeout>;
  const settle = () => { clearTimeout(wait); wait = setTimeout(() => void wake(nearest()), 180); };
  addEventListener('scroll', () => { if (!mouse.matches) settle(); }, { passive: true });
  addEventListener('resize', () => {
    const frame = canvas.parentElement;
    if (frame) player.resize(frame.clientWidth, frame.clientHeight);
    if (!mouse.matches) settle();
  });
  for (const t of tiles) {
    t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(wait); void wake(t); } });
    t.addEventListener('focus', () => { clearTimeout(wait); void wake(t); });
  }
  document.addEventListener('visibilitychange', () => player.setVisible(!document.hidden && active !== null));
  settle();
}

if (!switchLocale()) start();
