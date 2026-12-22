import { Player } from '../src/engine/player';
import type { Batch } from '../src/engine/batch';
import type { SceneDef, Viewport } from '../src/engine/types';

const setup = (reducedMotion = false) => {
  const draws: number[] = [], sizes: Viewport[] = [];
  let ended = 0, frames = 0;
  const def: SceneDef = {
    name: 'x', params: {}, intro: 2, poster: 5,
    create: (_p, v) => { sizes.push(v); return { resize: (n) => { sizes.push(n); }, draw: (t) => { draws.push(t); } }; },
  };
  const renderer = { resize() {}, draw(_b: Batch) { frames++; }, dispose() {} };
  const p = new Player(renderer, { reducedMotion, onIntroEnd: () => { ended++; } });
  p.resize(390, 700);
  const run = (from: number, ms: number, step: number) => { for (let t = from; t <= from + ms; t += step) p.tick(t); };
  return { p, def, draws, sizes, run, ended: () => ended, frames: () => frames };
};

test('рисует не чаще 30 раз в секунду и на 60, и на 120 Гц', () => {
  for (const step of [1000 / 60, 1000 / 120]) {
    const s = setup(); s.p.load(s.def, {}); s.p.play();
    const before = s.frames(); s.run(0, 1000, step);
    expect(s.frames() - before).toBeGreaterThan(27);
    expect(s.frames() - before).toBeLessThanOrEqual(32);
  }
});

test('долгий перерыв не проматывает сцену', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play();
  s.run(0, 500, 20);
  const t = s.p.time; s.p.tick(5500);
  expect(s.p.time - t).toBeLessThanOrEqual(0.1 + 1e-6);
});

test('поворот экрана не сбрасывает время', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play(); s.run(0, 1000, 20);
  const t = s.p.time; expect(t).toBeGreaterThan(0.8);
  s.p.resize(844, 330);
  expect(s.p.time).toBe(t);
  expect(s.sizes.at(-1)).toMatchObject({ width: 844, height: 330 });
});

test('на слабом устройстве знаки крупнее, но не больше 14', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play();
  const start = s.p.cell; s.run(0, 60 * 50 + 100, 50);
  expect(s.p.cell).toBe(start + 1);
  s.run(4000, 100_000, 50);
  expect(s.p.cell).toBe(14);
});

test('ровные 30 кадров не считаются медленными', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play();
  const start = s.p.cell; s.run(0, 20_000, 1000 / 60);
  expect(s.p.cell).toBe(start);
});

test('конец вступления сообщается один раз', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play(); s.run(0, 4000, 20);
  expect(s.ended()).toBe(1);
});

test('пауза и скрытая вкладка останавливают рисование', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play(); s.run(0, 300, 20);
  s.p.setVisible(false); const n = s.frames(); s.run(400, 300, 20); expect(s.frames()).toBe(n);
  s.p.setVisible(true); s.run(800, 300, 20); expect(s.frames()).toBeGreaterThan(n);
  s.p.pause(); const m = s.frames(); s.p.setVisible(true); s.run(1200, 300, 20); expect(s.frames()).toBe(m);
});

test('«меньше движения»: один готовый кадр, запуск по кнопке с начала', () => {
  const s = setup(true); s.p.load(s.def, {});
  expect(s.draws).toEqual([5]); expect(s.ended()).toBe(1);
  s.run(0, 500, 20); expect(s.draws).toEqual([5]);
  s.p.play(); s.run(1000, 200, 20);
  expect(s.p.time).toBeGreaterThan(0); expect(s.p.time).toBeLessThan(1);
});

test('keepTime сохраняет время при правке открытки', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play(); s.run(0, 1000, 20);
  const t = s.p.time;
  s.p.load(s.def, {}, { keepTime: true }); expect(s.p.time).toBe(t);
  s.p.load(s.def, {}); expect(s.p.time).toBe(0);
});

test('skipIntro переносит к готовому тексту, но не назад', () => {
  const s = setup(); s.p.load(s.def, {}); s.p.play(); s.p.skipIntro();
  expect(s.p.time).toBe(2); expect(s.ended()).toBe(1);
  s.run(0, 1000, 20); const t = s.p.time; s.p.skipIntro(); expect(s.p.time).toBe(t);
});

test.each([75, 99.98, 144])('экран %s Гц: около 30 кадров, плотность не падает', (hz) => {
  const s = setup(); s.p.load(s.def, {}); s.p.play();
  const start = s.p.cell, before = s.frames();
  s.run(0, 10_000, 1000 / hz);
  expect((s.frames() - before) / 10).toBeGreaterThan(28.5);
  expect((s.frames() - before) / 10).toBeLessThan(31.5);
  expect(s.p.cell).toBe(start);
});
