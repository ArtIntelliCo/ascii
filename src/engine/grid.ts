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
  }
  private readonly size: number;

  clear(): void { this.z.fill(-Infinity); }

  put(col: number, row: number, z: number, ch: string, c: RGB, glow: number): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const i = row * this.cols + col;
    if (z < this.z[i]!) return;
    this.z[i] = z; this.ch[i] = ch; this.color[i] = c; this.glow[i] = glow;
  }

  flush(out: Batch): void {
    for (let i = 0; i < this.z.length; i++) {
      if (this.z[i] === -Infinity) continue;
      const col = i % this.cols, row = (i / this.cols) | 0;
      const c = this.color[i]!;
      out.push(lookChar(this.look, this.ch[i]!, c, col, row), (col + 0.5) * this.cellW, (row + 0.5) * this.cellH, this.size, c, 1, this.glow[i]!);
    }
  }
}
