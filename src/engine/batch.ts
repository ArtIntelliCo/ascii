import type { RGB } from './types';

/** Мягкий цвет под знаками: маленькая картинка, пиксель на ячейку сетки, RGBA с умноженной прозрачностью. */
export interface Backdrop { cols: number; rows: number; cellW: number; cellH: number; data: Uint8Array }

/** Буква поздравления на экране: где она сейчас и когда появилась. */
export interface Letter { ch: string; x: number; y: number; size: number; born: number }
/** Поздравление, которое меняют на ходу. Живёт в проигрывателе, рисует его drawGreeting. */
export class Words {
  /** Свои часы: не зависят от времени сцены. */
  now = 0;
  dt = 0;
  /** Текст правили: дальше он проявляется по этим часам, а не по вступлению сцены. */
  edited = false;
  /** Без движения: сразу готовый вид. */
  still = false;
  list: Letter[] = [];
  gone: (Letter & { left: number })[] = [];
  box = { cx: 0, cy: 0, width: 0, height: 0, size: 1, dark: 0 };
}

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
  /** Оси знака в долях size: вправо (ax, ay) и вниз (bx, by). Обычный знак — (1, 0) и (0, 1). */
  ax = new Float32Array(1024);
  ay = new Float32Array(1024);
  bx = new Float32Array(1024);
  by = new Float32Array(1024);
  /** Номер знака в chars. */
  glyph = new Uint16Array(1024);
  readonly chars: string[] = [];
  backdrop: Backdrop | null = null;
  words: Words | null = null;
  private ids = new Map<string, number>();

  clear(): void { this.count = 0; this.backdrop = null; }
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
    this.ax[i] = 1; this.ay[i] = 0; this.bx[i] = 0; this.by[i] = 1;
  }

  /** Знак, лежащий на поверхности: повёрнут и сжат перспективой. Оси — в долях size. */
  pushSkewed(ch: string, x: number, y: number, size: number, axes: readonly [number, number, number, number], c: RGB, alpha: number, glow: number): void {
    this.push(ch, x, y, size, c, alpha, glow);
    const i = this.count - 1;
    this.ax[i] = axes[0]; this.ay[i] = axes[1]; this.bx[i] = axes[2]; this.by[i] = axes[3];
  }

  private grow(): void {
    const n = this.x.length * 2;
    const f = (a: Float32Array) => { const b = new Float32Array(n); b.set(a); return b; };
    this.x = f(this.x); this.y = f(this.y); this.size = f(this.size);
    this.r = f(this.r); this.g = f(this.g); this.b = f(this.b);
    this.ax = f(this.ax); this.ay = f(this.ay); this.bx = f(this.bx); this.by = f(this.by);
    this.alpha = f(this.alpha); this.glow = f(this.glow);
    const glyph = new Uint16Array(n); glyph.set(this.glyph); this.glyph = glyph;
  }
}
