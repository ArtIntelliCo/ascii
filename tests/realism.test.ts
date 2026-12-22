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
