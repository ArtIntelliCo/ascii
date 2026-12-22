import type { Batch } from './batch';
import { ADVANCE } from './layout';
import { hash2 } from './random';
import type { Look, RGB, Viewport } from './types';

/** Знаки вида от тусклого к яркому. original — знак выбирает сама сцена. */
const RAMPS: Record<Exclude<Look, 'original'>, string[]> = {
  dots: [...'·•●'],
  blocks: [...'░▒▓█'],
  binary: [...'01'],
  letters: [...'iltfcvxzYUJCLQOZMW'],
};

/** Знак для точки: свой у вида original, иначе из набора вида по яркости c. */
export function lookChar(look: Look, ch: string, c: RGB, a: number, b: number): string {
  if (look === 'original') return ch;
  const ramp = RAMPS[look];
  if (look === 'binary') return ramp[hash2(a, b) < 0.5 ? 0 : 1]!;
  const light = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)))]!;
}

/** Сколько места в клетке занимает знак: от этого зависит, насколько ярок цвет под ним. */
const INK: Record<string, number> = {
  '.': 0.12, ',': 0.12, "'": 0.12, '`': 0.1, ':': 0.22, '-': 0.24, '~': 0.3, '^': 0.3, '"': 0.25, '=': 0.42, '+': 0.42, '*': 0.5,
  '|': 0.4, '/': 0.4, '\\': 0.4, '(': 0.4, ')': 0.4, '!': 0.35, l: 0.45, r: 0.45, i: 0.45, o: 0.6, v: 0.55, x: 0.62, X: 0.75, '%': 0.85, '&': 0.9, '#': 0.95, '@': 1,
};
const UNDER = 0.72;

/** Сетка символов: в каждой ячейке остаётся ближайший к зрителю знак (больший z). */
export class Grid {
  readonly cols: number;
  readonly rows: number;
  readonly cellW: number;
  readonly cellH: number;
  private z: Float32Array;
  private glow: Float32Array;
  private ch: string[];
  private color: RGB[];
  private under: Uint8Array;

  constructor(v: Viewport, private look: Look = 'original') {
    this.size = v.cell;
    this.cellW = v.cell * ADVANCE;
    this.cellH = Math.max(1, Math.round(v.cell * 1.18));
    this.cols = Math.ceil(v.width / this.cellW);
    this.rows = Math.ceil(v.height / this.cellH);
    const n = this.cols * this.rows;
    this.z = new Float32Array(n).fill(-Infinity);
    this.glow = new Float32Array(n);
    this.ch = new Array<string>(n).fill('');
    this.color = new Array<RGB>(n).fill([0, 0, 0]);
    this.under = new Uint8Array(n * 4);
  }
  private readonly size: number;
  /** Картинка из случайных точек: цвет под знаками усредняем по соседям, чтобы не рябил. */
  private soft = false;

  /** Насколько близко к зрителю то, что сейчас видно в клетке. */
  depth(col: number, row: number): number {
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -Infinity : this.z[row * this.cols + col]!;
  }

  clear(): void { this.z.fill(-Infinity); }

  put(col: number, row: number, z: number, ch: string, c: RGB, glow = 0): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const i = row * this.cols + col;
    if (z < this.z[i]!) return;
    this.z[i] = z; this.ch[i] = ch; this.color[i] = c; this.glow[i] = glow;
  }

  /** Закрывает дыры в облаке точек: пустая клетка, почти окружённая полными, берёт соседнюю. */
  mend(): void {
    this.soft = true;
    const { cols, rows, z } = this, holes: [number, number][] = [];
    for (let row = 1; row < rows - 1; row++) for (let col = 1; col < cols - 1; col++) {
      const i = row * cols + col;
      if (z[i] !== -Infinity) continue;
      let full = 0, best = -1;
      for (const d of [-cols - 1, -cols, -cols + 1, -1, 1, cols - 1, cols, cols + 1]) if (z[i + d] !== -Infinity) { full++; if (best < 0 || z[i + d]! < z[best]!) best = i + d; }
      if (full >= 5) holes.push([i, best]);
    }
    for (const [i, from] of holes) { this.z[i] = z[from]!; this.ch[i] = this.ch[from]!; this.color[i] = this.color[from]!; this.glow[i] = 0; }
  }

  private blur(): void {
    const { cols, rows, under } = this, from = under.slice();
    for (let row = 1; row < rows - 1; row++) for (let col = 1; col < cols - 1; col++) {
      const i = (row * cols + col) * 4, up = i - cols * 4, down = i + cols * 4;
      for (let j = i; j < i + 4; j++) {
        const u = j - i + up, d = j - i + down;
        under[j] = (from[j]! * 4 + (from[j - 4]! + from[j + 4]! + from[u]! + from[d]!) * 2 + from[u - 4]! + from[u + 4]! + from[d - 4]! + from[d + 4]!) / 16;
      }
    }
  }

  /** Отдаёт кадр: слой цвета и знаки. signs = false — только цвет: знаки сцена рисует сама. */
  flush(out: Batch, signs = true): void {
    const { under } = this;
    under.fill(0);
    out.backdrop = { cols: this.cols, rows: this.rows, cellW: this.cellW, cellH: this.cellH, data: under };
    for (let i = 0; i < this.z.length; i++) {
      if (this.z[i] === -Infinity) continue;
      const col = i % this.cols, row = (i / this.cols) | 0;
      const c = this.color[i]!, k = (this.soft ? Math.max(0.3, INK[this.ch[i]!] ?? 0.65) : INK[this.ch[i]!] ?? 0.65) * UNDER;
      for (let j = 0; j < 3; j++) under[i * 4 + j] = Math.min(1, Math.max(0, c[j]!)) * k * 255;
      under[i * 4 + 3] = k * 255;
      if (signs) out.push(lookChar(this.look, this.ch[i]!, c, col, row), (col + 0.5) * this.cellW, (row + 0.5) * this.cellH, this.size, c, 1, this.glow[i]!);
    }
    if (this.soft) this.blur();
  }
}
