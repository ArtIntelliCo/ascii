import type { Batch } from '../src/engine/batch';
import { Player } from '../src/engine/player';
import { scenes } from '../src/scenes';

const setup = (reducedMotion = false) => {
  let ms = 0, seen: { ch: string; x: number; alpha: number }[] = [], under = 0;
  const renderer = {
    resize() {}, dispose() {},
    draw(b: Batch) {
      seen = [];
      for (let i = 0; i < b.count; i++) if (/[А-ЯЁа-яё]/.test(b.charAt(i))) seen.push({ ch: b.charAt(i), x: b.x[i]!, alpha: b.alpha[i]! });
      const d = b.backdrop!; under = d.data[(Math.floor(d.rows * 0.92) * d.cols + (d.cols >> 1)) * 4 + 3]!;
    },
  };
  const p = new Player(renderer, { reducedMotion }), def = scenes.sakura!;
  p.resize(390, 640);
  const show = (text: string, first = false) => p.load(def, { text }, { keepTime: !first });
  /** Проигрывает s секунд и отдаёт для каждого кадра прозрачность букв ch. */
  const run = (s: number, ch: string) => { const out: number[] = []; for (let i = 0; i < s * 30; i++) { ms += 1000 / 30; p.tick(ms); out.push(Math.max(0, ...seen.filter((l) => l.ch === ch).map((l) => l.alpha))); } return out; };
  return { p, show, run, seen: () => seen, under: () => under };
};
const steps = (a: number[]) => Math.max(...a.map((v, i) => (i ? Math.abs(v - a[i - 1]!) : 0)));

test('включили текст: он проявляется плавно, картинка не перескакивает', () => {
  const s = setup(); s.show('', true); s.run(2, 'Ж');
  const t = s.p.time; s.show('ЖЖЖ');
  expect(s.p.time).toBe(t);
  const a = s.run(2, 'Ж');
  expect(a[0]).toBeLessThan(0.2); expect(a.at(-1)).toBe(1); expect(steps(a)).toBeLessThan(0.25);
  expect(s.seen()).toHaveLength(3);
});

test('выключили текст: он плавно гаснет, затемнение под ним тоже', () => {
  const s = setup(); s.show('ЖЖЖ', true); s.run(9, 'Ж');
  const dark = s.under(); s.show('');
  const a = s.run(2, 'Ж');
  expect(a[0]).toBeGreaterThan(0.7); expect(a.at(-1)).toBe(0); expect(steps(a)).toBeLessThan(0.25);
  expect(s.seen()).toHaveLength(0); expect(s.under()).toBeGreaterThan(dark * 1.5);
});

test('дописали букву: прежние остаются на месте и не мигают, новая проявляется', () => {
  const s = setup(); s.show('ЖЖ', true); s.run(9, 'Ж');
  const x = s.seen()[0]!.x; s.show('ЖЖЯ');
  const first = s.run(1 / 30, 'Ж')[0]!;
  expect(first).toBe(1);
  expect(Math.abs(s.seen().find((l) => l.ch === 'Ж')!.x - x)).toBeLessThan(6);
  const a = s.run(1.5, 'Я'); expect(a[0]).toBeLessThan(0.3); expect(a.at(-1)).toBe(1);
});

test('на паузе и при «меньше движения» текст меняется сразу', () => {
  for (const still of [true, false]) {
    const s = setup(still); s.show('', true); if (!still) { s.run(1, 'Ж'); s.p.pause(); }
    s.show('ЖЖ'); expect(s.seen().map((l) => l.alpha)).toEqual([1, 1]);
    s.show(''); expect(s.seen()).toHaveLength(0);
  }
});

test('«заново» снова показывает вступление', () => {
  const s = setup(); s.show('', true); s.run(1, 'Ж'); s.show('Ж'); s.run(2, 'Ж');
  s.p.restart(); expect(s.run(1, 'Ж').at(-1)).toBe(0);
});
