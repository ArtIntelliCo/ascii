import type { Value } from '../card/call';
import { Batch, Words } from './batch';
import type { Renderer } from './renderer';
import type { Scene, SceneDef, Viewport } from './types';

export interface PlayerOptions { reducedMotion: boolean; onIntroEnd?(): void }

/** 30 кадров в секунду в среднем на экране любой частоты. */
const FRAME = 1000 / 30;
/** Кадры дольше SLOW мс подряд означают, что устройство не справляется. */
const SLOW = 45;
const MAX_CELL = 14;

export class Player {
  time = 0;
  cell = 8;
  private def: SceneDef | null = null;
  private scene: Scene | null = null;
  private batch = new Batch();
  private view = { width: 0, height: 0 };
  private last = -1;
  private due = 0;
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
    if (!opt.keepTime) { this.time = 0; this.ended = false; this.batch.words = new Words(); } else this.batch.words!.edited = true;
    if (this.o.reducedMotion && !this.playing) this.time = def.poster;
    this.redraw();
    this.schedule();
  }

  play(): void {
    // Неподвижный кадр «меньше движения» запускаем с начала, обычную паузу — с того же места.
    if (this.o.reducedMotion && !this.playing && this.def && this.time === this.def.poster) { this.time = 0; this.batch.words = new Words(); }
    this.playing = true;
    this.last = -1;
    this.schedule();
  }
  pause(): void { this.playing = false; }
  restart(): void { this.time = 0; this.batch.words = new Words(); this.ended = false; this.play(); }

  skipIntro(): void {
    if (!this.def || this.time >= this.def.intro) return;
    this.time = this.def.intro;
    this.redraw();
  }

  tap(x: number, y: number): void {
    this.scene?.tap?.(x, y, this.time);
    if (this.paused) this.redraw();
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
    if (this.last < 0) { this.last = ms; this.due = ms + FRAME; return; }
    if (ms < this.due - 2) return; // 2 мс — неровный шаг экрана
    this.due = Math.max(this.due + FRAME, ms);
    const gap = ms - this.last;
    this.last = ms;
    const dt = Math.min(0.1, gap / 1000);
    this.time += dt;
    this.watchSpeed(gap);
    this.redraw(dt);
  }

  /** Рисует текущий момент ещё раз, например после потери WebGL-контекста. */
  redraw(dt = 0): void {
    if (!this.scene || !this.def || !this.view.width) return;
    this.batch.clear();
    const words = (this.batch.words ??= new Words());
    words.dt = dt; words.now += dt;
    words.still = !this.playing;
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
    if (this.batch.words) this.batch.words.list = this.batch.words.list.map((l) => ({ ...l, size: 0 })); // встать на новое место сразу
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
