import { mulberry } from '../src/engine/random';
import { layoutText } from '../src/engine/layout';
import { Batch } from '../src/engine/batch';
import { Grid } from '../src/engine/grid';
import type { Look } from '../src/engine/types';
import { charsOf } from './helpers';

test('перенос по словам, выбор кегля', () => {
  const b = layoutText('С Новым годом, Катя!', 320, 160, { min: 14, max: 40 });
  expect(b.lines.join(' ')).toBe('С Новым годом, Катя!');
  expect(b.width).toBeLessThanOrEqual(320);
  expect(b.height).toBeLessThanOrEqual(160);
  expect(b.size).toBeGreaterThan(24);
});

test('120 букв без пробелов остаются на экране', () => {
  const b = layoutText('Ж'.repeat(120), 320, 200, { min: 14, max: 40 });
  expect(b.lines.join('')).toBe('Ж'.repeat(120));
  expect(b.width).toBeLessThanOrEqual(320);
  expect(b.height).toBeLessThanOrEqual(200);
});

test('если не помещается даже мелким кеглем, уменьшаем ниже min, но не обрезаем', () => {
  const b = layoutText('Ж'.repeat(120), 200, 60, { min: 14, max: 40 });
  expect(b.lines.join('')).toHaveLength(120);
  expect(b.height).toBeLessThanOrEqual(60);
});

test('обычные слова не рвутся, если есть кегль без разрыва', () => {
  const b = layoutText('Поздравляем', 180, 300, { min: 14, max: 40 });
  expect(b.lines).toEqual(['Поздравляем']);
});

test('перевод строки сохраняется', () =>
  expect(layoutText('Катя!\nУра!', 320, 200, { min: 14, max: 40 }).lines).toEqual(['Катя!', 'Ура!']));

test('глубина и границы сетки', () => {
  const g = new Grid({ width: 100, height: 100, cell: 10 });
  const out = new Batch();
  g.put(1, 1, 5, 'A', [1, 1, 1], 0);
  g.put(1, 1, 2, 'B', [1, 1, 1], 0);
  g.put(-1, 0, 9, 'C', [1, 1, 1], 0);
  g.flush(out);
  expect(charsOf(out)).toEqual(['A']);
  g.clear(); out.clear(); g.flush(out);
  expect(out.count).toBe(0);
});

test('Batch растёт и сохраняет данные', () => {
  const b = new Batch();
  for (let i = 0; i < 5000; i++) b.push('A', i, 0, 10, [1, 0.5, 0], 1, 0);
  expect(b.count).toBe(5000);
  expect(b.x[4999]).toBe(4999);
  expect(b.x[3]).toBe(3);
});

test('вид меняет знаки, но не места', () => {
  const cells = (look: Look) => {
    const g = new Grid({ width: 100, height: 100, cell: 10 }, look);
    const b = new Batch();
    g.put(1, 1, 1, 'A', [1, 1, 1], 0);
    g.put(2, 1, 1, 'A', [0.1, 0.1, 0.1], 0);
    g.flush(b);
    return b;
  };
  expect(cells('blocks').count).toBe(cells('original').count);
  expect(charsOf(cells('original'))).toEqual(['A', 'A']);
  expect(charsOf(cells('blocks'))).toEqual(['█', '░']);
  for (const c of charsOf(cells('binary'))) expect('01').toContain(c);
});

test('зерно повторяется', () => {
  expect(mulberry(7)()).toBe(mulberry(7)());
  expect(mulberry(7)()).not.toBe(mulberry(8)());
});
