import type { RGB } from './types';

/** Список знаков одного кадра. x, y — центр знака в CSS-пикселях, size — кегль. */
export class Batch {
  count = 0;
  x = new Float32Array(1024);
  y = new Float32Array(1024);
  size = new Float32Array(1024);
  r = new Float32Array(1024);
  g = new Float32Array(1024);
  b = new Float32Array(1024);
  alpha = new Float32Array(1024);
  glow = new Float32Array(1024);
  /** Номер знака в chars. */
  glyph = new Uint16Array(1024);
  readonly chars: string[] = [];
  private ids = new Map<string, number>();

  clear(): void { this.count = 0; }
  charAt(i: number): string { return this.chars[this.glyph[i]!]!; }

  push(ch: string, x: number, y: number, size: number, c: RGB, alpha: number, glow: number): void {
    if (this.count === this.x.length) this.grow();
    let id = this.ids.get(ch);
    if (id === undefined) { id = this.chars.push(ch) - 1; this.ids.set(ch, id); }
    const i = this.count++;
    this.glyph[i] = id;
    this.x[i] = x; this.y[i] = y; this.size[i] = size;
    this.r[i] = c[0]; this.g[i] = c[1]; this.b[i] = c[2];
    this.alpha[i] = alpha; this.glow[i] = glow;
  }

  private grow(): void {
    const n = this.x.length * 2;
    const f = (a: Float32Array) => { const b = new Float32Array(n); b.set(a); return b; };
    this.x = f(this.x); this.y = f(this.y); this.size = f(this.size);
    this.r = f(this.r); this.g = f(this.g); this.b = f(this.b);
    this.alpha = f(this.alpha); this.glow = f(this.glow);
    const glyph = new Uint16Array(n); glyph.set(this.glyph); this.glyph = glyph;
  }
}
