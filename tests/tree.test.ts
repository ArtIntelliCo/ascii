import { Batch } from '../src/engine/batch';
import { scenes, specs, sceneSource } from '../src/scenes';
import { parseCall } from '../src/card/call';
import { charsOf, glyphsOf } from './helpers';

const v = { width: 390, height: 700, cell: 8 };
const tree = scenes.tree!;
const shot = (text: string, t: number, view = v, look = 'original') => {
  const b = new Batch();
  tree.create({ text, look }, view).draw(t, b);
  return b;
};

test('одинаковая открытка — одинаковый кадр', () => expect(shot('Катя', 9)).toEqual(shot('Катя', 9)));

test('кадр зависит только от t, а не от прошлых кадров', () => {
  const s = tree.create({ text: 'Катя', look: 'original' }, v);
  const b = new Batch();
  s.draw(3, new Batch());
  s.draw(9, b);
  expect(charsOf(b)).toEqual(charsOf(shot('Катя', 9)));
});

test('ёлка растёт', () => expect(shot('', 4).count).toBeGreaterThan(shot('', 0.3).count + 500));

test('к концу вступления виден весь текст, раньше — нет', () => {
  const text = 'Ж'.repeat(120);
  expect(glyphsOf(shot(text, 7), 'Ж')).toHaveLength(0);
  expect(glyphsOf(shot(text, tree.intro), 'Ж')).toHaveLength(120);
});

test.each([[390, 700], [320, 480], [844, 330], [1440, 900]])('текст в пределах экрана и не налезает на соседние буквы: %i×%i', (width, height) => {
  const g = glyphsOf(shot('Ж'.repeat(120), tree.intro, { width, height, cell: 8 }), 'Ж');
  expect(g).toHaveLength(120);
  for (const s of g) {
    expect(s.x - s.size * 0.3).toBeGreaterThanOrEqual(0);
    expect(s.x + s.size * 0.3).toBeLessThanOrEqual(width);
    expect(s.y - s.size / 2).toBeGreaterThanOrEqual(0);
    expect(s.y + s.size / 2).toBeLessThanOrEqual(height);
  }
});

test('вид меняет ёлку, но не текст', () => {
  const b = shot('Жук', tree.intro, v, 'binary');
  expect(new Set(charsOf(b))).toEqual(new Set(['0', '1', 'Ж', 'у', 'к']));
});

test('исходник сцены доступен, параметры разбираются', () => {
  expect(sceneSource.tree).toContain('export');
  expect(parseCall('tree({ text: "Катя", look: "dots" })', specs).ok).toBe(true);
});

test('земля не заходит на полосу с текстом', () => {
  const b = shot('Катя', tree.intro);
  const top = Math.min(...['К', 'а', 'т', 'я'].flatMap((c) => glyphsOf(b, c).map((g) => g.y - g.size)));
  expect(glyphsOf(b, '-').filter((g) => g.y > top + 8)).toEqual([]);
});
