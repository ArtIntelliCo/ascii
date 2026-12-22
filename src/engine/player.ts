import type { Value } from '../card/call';
import { Batch } from './batch';
import type { Renderer } from './renderer';
import type { Scene, SceneDef, Viewport } from './types';

export interface PlayerOptions { reducedMotion: boolean; onIntroEnd?(): void }

/** Кадр не чаще чем раз в FRAME мс (30 к/с с запасом на неровный шаг экрана). */
const FRAME = 31;
/** Кадры дольше SLOW мс подряд означают, что устройство не справляется. */
const SLOW = 40;
const MAX_CELL = 14;

export class Player {
  time = 0;
  cell = 8;
  private def: SceneDef | null = null;
  private scene: Scene | null = null;
  private batch = new Batch();
  private view = { width: 0, height: 0 };
  private last = -1;
  private slow = 0;
  private playing = false;
  private visible = true;
  private ended = false;
  private raf = 0;

  constructor(private renderer: Pick<Renderer, 'resize' | 'draw' | 'dispose'>, private o: PlayerOptions) {
    this.playing = !o.reducedMotion;
  }

  get paused(): boolean { return !this.playing; }

  load(def: SceneDef, params: Record<string, Value>, opt: { keepTime?: boolean } = {}): void {
    this.def = def;
    this.scene = def.create(params, this.viewport());
    if (!opt.keepTime) { this.time = 0; this.ended = false; }
    if (this.o.reducedMotion && !this.playing) this.time = def.poster;
    this.redraw();
    this.schedule();
  }

  play(): void {
    // Неподвижный кадр «меньше движения» запускаем с начала, обычную паузу — с того же места.
    if (this.o.reducedMotion && !this.playing && this.def && this.time === this.def.poster) this.time = 0;
    this.playing = true;
    this.last = -1;
    this.schedule();
  }
  pause(): void { this.playing = false; }
  restart(): void { this.time = 0; this.ended = false; this.play(); }

  skipIntro(): void {
    if (!this.def || this.time >= this.def.intro) return;
    this.time = this.def.intro;
    this.redraw();
  }

  /** Вкладка скрыта или сцена ушла с экрана: не рисуем, но и паузу человека не трогаем. */
  setVisible(v: boolean): void {
    this.visible = v;
    this.last = -1;
    this.schedule();
  }

  resize(width: number, height: number): void {
    const first = !this.view.width;
    this.view = { width: Math.max(1, width), height: Math.max(1, height) };
    if (first) this.cell = Math.min(11, Math.max(6, Math.round(Math.min(width, height) / 60)));
    this.applySize();
  }

  tick(ms: number): void {
    if (!this.def || !this.playing || !this.visible) return;
    if (this.last < 0) { this.last = ms; return; }
    const gap = ms - this.last;
    if (gap < FRAME) return;
    this.last = ms;
    this.time += Math.min(0.1, gap / 1000);
    this.watchSpeed(gap);
    this.redraw();
  }

  /** Рисует текущий момент ещё раз, например после потери WebGL-контекста. */
  redraw(): void {
    if (!this.scene || !this.def || !this.view.width) return;
    this.batch.clear();
    this.scene.draw(this.time, this.batch);
    this.renderer.draw(this.batch);
    if (!this.ended && this.time >= this.def.intro) { this.ended = true; this.o.onIntroEnd?.(); }
  }

  dispose(): void {
    this.playing = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.renderer.dispose();
  }

  private viewport(): Viewport { return { ...this.view, cell: this.cell }; }

  private applySize(): void {
    this.renderer.resize(this.viewport(), Math.min(2, globalThis.devicePixelRatio || 1));
    this.scene?.resize(this.viewport());
    this.redraw();
  }

  private watchSpeed(gap: number): void {
    if (gap > 250) return; // вкладка спала, это не скорость
    this.slow = gap > SLOW ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow < 60) return;
    this.slow = 0;
    if (this.cell < MAX_CELL) { this.cell++; this.applySize(); }
  }

  private schedule(): void {
    if (this.raf || !this.playing || !this.visible || typeof requestAnimationFrame === 'undefined') return;
    const loop = (ms: number) => {
      this.raf = 0;
      this.tick(ms);
      this.schedule();
    };
    this.raf = requestAnimationFrame(loop);
  }
}
