import { Batch } from '../src/engine/batch';
import { Grid } from '../src/engine/grid';
import { scenes } from '../src/scenes';
import { clay, sculpt } from '../src/scenes/clay.js';

const view = { width: 300, height: 300, cell: 10 };
const at = (b: Batch, x: number, y: number) => {
  const d = b.backdrop!, i = (Math.floor(y / d.cellH) * d.cols + Math.floor(x / d.cellW)) * 4;
  return [d.data[i]!, d.data[i + 1]!, d.data[i + 2]!, d.data[i + 3]!];
};

test('под знаками лежит их цвет: плотный знак ярче редкого, пустая клетка прозрачна', () => {
  const g = new Grid(view), b = new Batch();
  g.put(1, 1, 0, '@', [1, 0.5, 0]); g.put(3, 1, 0, '.', [1, 0.5, 0]);
  g.flush(b);
  const px = (col: number) => at(b, (col + 0.5) * g.cellW, 1.5 * g.cellH);
  expect(px(1)[0]).toBeGreaterThan(px(3)[0]! * 3);
  expect(px(1)[0]).toBeGreaterThan(px(1)[1]!);
  expect(px(2)).toEqual([0, 0, 0, 0]);
  b.clear();
  expect(b.backdrop).toBeNull();
});

test('mend закрывает одиночные дыры, но не края', () => {
  const g = new Grid(view), b = new Batch();
  for (let r = 2; r < 7; r++) for (let c = 2; c < 7; c++) if (r !== 4 || c !== 4) g.put(c, r, 0, '#', [1, 1, 1]);
  g.mend(); g.flush(b);
  expect(b.count).toBe(25);
});

test('ближняя фигура бросает тень на дальнюю вниз и вправо от света', () => {
  const light = (withBall: boolean) => {
    const g = new Grid({ width: 300, height: 300, cell: 5 }), b = new Batch(), { parts, box, ball } = clay();
    box(0, 0, 0, 0.9, 0.9, [0.8, 0.8, 0.8]);
    if (withBall) ball(-0.2, 0.2, 0.25, 0.2, 0.2, [0.8, 0.8, 0.8]);
    sculpt(g, parts, 150, 150, 150, 0); g.flush(b);
    return (x: number, y: number) => at(b, x, y)[0]!;
  };
  const plain = light(false), shaded = light(true);
  expect(shaded(160, 160)).toBeLessThan(plain(160, 160) * 0.85); // за шаром
  expect(shaded(60, 240)).toBeGreaterThan(plain(60, 240) * 0.95); // далеко от него
});

test('слой цвета темнеет под надписью вместе со знаками', () => {
  const box = (text: string) => { const b = new Batch(); scenes.heart!.create({ text }, { width: 600, height: 600, cell: 8 }).draw(20, b); return at(b, 300, 312)[0]!; };
  expect(box('Ж')).toBeLessThan(box('') * 0.6);
});

const frame = (name: string, t: number, params = {}) => { const b = new Batch(); scenes[name]!.create({ text: '', ...params }, { width: 390, height: 640, cell: 7 }).draw(t, b); return b; };
/** Доля закрашенных клеток и средняя яркость слоя цвета. */
const cover = (b: Batch) => {
  const d = b.backdrop!, n = d.cols * d.rows; let full = 0, light = 0;
  for (let i = 0; i < n; i++) { if (d.data[i * 4 + 3]! > 30) full++; light += (d.data[i * 4]! + d.data[i * 4 + 1]! + d.data[i * 4 + 2]!) / 3; }
  return { full: full / n, light: light / n };
};

test.each([['sakura', 6], ['seasons', 8], ['santa', 7]])('дневная сцена %s залита цветом до краёв и светлая', (name, t) => {
  const { full, light } = cover(frame(name as string, t as number));
  expect(full).toBeGreaterThan(0.97);
  expect(light).toBeGreaterThan(55);
});

test('в сакуре день сменяется закатом: синего меньше, чем красного', () => {
  const sky = (t: number) => { const d = frame('sakura', t).backdrop!, i = (Math.floor(d.rows * 0.42) * d.cols + d.cols - 3) * 4; return d.data[i]! - d.data[i + 2]!; };
  expect(sky(6)).toBeLessThan(0);
  expect(sky(18)).toBeGreaterThan(0);
});

test('у цветка из слов плотные лепестки: под буквами есть цвет, а дальние буквы закрыты', () => {
  const b = frame('flower', 14.5, { text: 'Катя' });
  expect(cover(b).full).toBeGreaterThan(0.12);
  let hidden = 0; for (let i = 0; i < b.count; i++) if (b.alpha[i]! < 0.3) hidden++;
  expect(hidden).toBeGreaterThan(b.count * 0.15);
});
