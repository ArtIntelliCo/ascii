import { Batch } from '../src/engine/batch';
import type { Viewport } from '../src/engine/types';
import { formatCall, parseCall } from '../src/card/call';
import { locales, t as dict } from '../src/i18n';
import { scenes, specs, sceneSource } from '../src/scenes';
import { charsOf } from './helpers';

const names = ['tree', 'santa', 'flower', 'aurora', 'fireworks', 'heart', 'cake', 'globe', 'balloons', 'space', 'rain', 'cat', 'sakura', 'seasons', 'whale', 'train'];
const phone: Viewport = { width: 390, height: 700, cell: 7 };
const make = (name: string, params: Record<string, string | number>, v = phone) => scenes[name]!.create(params, v);
const at = (name: string, t: number, params: Record<string, string | number> = { text: 'Катя, ура!' }, v = phone) => {
  const b = new Batch();
  make(name, params, v).draw(t, b);
  return b;
};
/** Буквы поздравления: они крупнее знаков самой картинки. */
const letters = (b: Batch, ch: string) =>
  charsOf(b).flatMap((c, i) => (c === ch && b.size[i]! > 9 ? [{ x: b.x[i]!, y: b.y[i]!, size: b.size[i]!, alpha: b.alpha[i]! }] : []));

test('весь набор на месте', () => expect(Object.keys(scenes).sort()).toEqual([...names].sort()));

describe.each(names)('%s', (name) => {
  test('кадр зависит только от времени и параметров', () => {
    const s = make(name, { text: 'Катя' });
    s.draw(2, new Batch());
    const b = new Batch();
    s.draw(7.5, b);
    const c = at(name, 7.5, { text: 'Катя' });
    expect(charsOf(b)).toEqual(charsOf(c));
    expect(Array.from(b.x.slice(0, b.count))).toEqual(Array.from(c.x.slice(0, c.count)));
  });

  test('картинка есть и в начале, и в конце, и без текста', () => {
    expect(at(name, 1.5).count).toBeGreaterThan(50);
    expect(at(name, scenes[name]!.intro).count).toBeGreaterThan(800);
    expect(at(name, scenes[name]!.poster, { text: '' }).count).toBeGreaterThan(800);
    expect(at(name, 300).count).toBeGreaterThan(800);
  });

  test.each([[390, 700], [320, 480], [844, 340], [1440, 900]])('120 букв видны целиком и не двигаются: %i×%i', (width, height) => {
    const s = make(name, { text: 'Ж'.repeat(120) }, { width, height, cell: 7 });
    const a = new Batch(), b = new Batch();
    s.draw(scenes[name]!.intro, a);
    s.draw(scenes[name]!.intro + 5, b);
    const seen = letters(a, 'Ж'), later = letters(b, 'Ж');
    expect(seen).toHaveLength(120);
    seen.forEach((l, i) => {
      expect(l.alpha).toBeGreaterThan(0.85);
      expect(l.x - l.size * 0.3).toBeGreaterThanOrEqual(0);
      expect(l.x + l.size * 0.3).toBeLessThanOrEqual(width);
      expect(l.y - l.size / 2).toBeGreaterThanOrEqual(0);
      expect(l.y + l.size / 2).toBeLessThanOrEqual(height);
      expect(Math.hypot(l.x - later[i]!.x, l.y - later[i]!.y)).toBeLessThan(0.5);
    });
  });

  test('нет сломанных чисел', () => {
    for (const time of [0, 0.01, 3, 6, 9, 40]) {
      const b = at(name, time);
      for (const a of [b.x, b.y, b.size, b.r, b.g, b.b, b.alpha, b.glow])
        for (let i = 0; i < b.count; i++) if (!Number.isFinite(a[i]!)) throw new Error(`не число в кадре ${time}`);
    }
  });

  test('вид меняет картинку', () => {
    const own = new Set(charsOf(at(name, 8, { text: 'Ж' })));
    const dots = new Set(charsOf(at(name, 8, { text: 'Ж', look: 'dots' })));
    for (const c of dots) expect('·•●Ж').toContain(c);
    expect(dots).not.toEqual(own);
  });

  test('случайность только от зерна, исходник доступен', () => {
    expect(sceneSource[name]).not.toContain('Math.random');
    expect(sceneSource[name]).not.toContain('Date');
  });

  test.each(locales)('тексты на языке %s', (l) => {
    const d = dict(l) as unknown as Record<string, Record<string, string>>;
    for (const part of ['names', 'greeting', 'sceneAlt']) expect(d[part]![name]).toBeTruthy();
  });
});

test('цвет и число свечей меняют картинку', () => {
  const mean = (b: Batch, a: Float32Array) => a.slice(0, b.count).reduce((s, x) => s + x, 0) / b.count;
  for (const name of ['flower', 'heart', 'aurora']) {
    const blue = at(name, 8, { text: 'Катя', color: 'blue' }), red = at(name, 8, { text: 'Катя', color: 'red' });
    expect(mean(blue, blue.b)).toBeGreaterThan(mean(red, red.b));
  }
  const glow = (n: number) => { const b = at('cake', 6.5, { text: '', candles: n }); return b.glow.slice(0, b.count).filter((g) => g > 0).length; };
  expect(glow(30)).toBeGreaterThan(glow(3));
  expect(glow(100)).toBeGreaterThan(glow(30));
});

test('касание задувает свечи', () => {
  const s = make('cake', { text: '', candles: 10 });
  const flames = (t: number) => { const b = new Batch(); s.draw(t, b); return charsOf(b).filter((c) => c === '^' || c === "'").length; };
  expect(flames(12)).toBeGreaterThan(5);
  s.tap!(195, 200, 12);
  expect(flames(12.9)).toBe(0);
  expect(flames(30)).toBeGreaterThan(5);
});

test('параметры сцен разбираются и печатаются', () => {
  for (const src of ['cake({ text: "Катя", candles: 30 })', 'flower({ text: "Катя", color: "violet", look: "blocks" })']) {
    const r = parseCall(src, specs);
    expect(r.ok && formatCall(r.call)).toBe(src);
  }
  expect(parseCall('cake({ candles: 0 })', specs).ok).toBe(false);
  expect(parseCall('tree({ color: "red" })', specs).ok).toBe(false);
});

describe.each(['tree', 'santa', 'flower', 'heart', 'cake', 'globe', 'space'])('%s: надпись на картинке', (name) => {
  test.each([[1440, 900], [1000, 770], [844, 340], [390, 700]])('%i×%i', (width, height) => {
    const b = at(name, scenes[name]!.intro, { text: 'ЖЖЖЖ ЖЖЖ' }, { width, height, cell: 8 });
    const seen = letters(b, 'Ж');
    const left = Math.min(...seen.map((l) => l.x)), right = Math.max(...seen.map((l) => l.x));
    const top = Math.min(...seen.map((l) => l.y)), bottom = Math.max(...seen.map((l) => l.y));
    expect(Math.abs((left + right) / 2 - width / 2)).toBeLessThan(width * 0.03);
    // Под буквами есть картинка, и она притемнена.
    const under = charsOf(b).flatMap((_, i) => (b.size[i]! < seen[0]!.size * 0.9 && b.x[i]! > left && b.x[i]! < right && b.y[i]! > top - 8 && b.y[i]! < bottom + 8 ? [b.alpha[i]!] : []));
    expect(under.length).toBeGreaterThan(8);
    expect(Math.max(...under)).toBeLessThan(0.4);
  });
});
