import type { ParamSpec, Value } from '../card/call';
import type { Batch } from './batch';

export type RGB = readonly [number, number, number];
/** width, height — CSS-пиксели; cell — кегль сетки. */
export interface Viewport { width: number; height: number; cell: number }
export const LOOKS = ['original', 'dots', 'blocks', 'binary', 'letters'] as const;
export type Look = (typeof LOOKS)[number];

export interface Scene {
  resize(v: Viewport): void;
  /** Рисует момент t (секунды). Один и тот же t даёт один и тот же кадр. */
  draw(t: number, out: Batch): void;
  /** Касание в точке сцены (CSS-пиксели) в момент t. */
  tap?(x: number, y: number, t: number): void;
}
export interface SceneDef {
  name: string;
  params: Record<string, ParamSpec>;
  /** Когда закончилось вступление и весь текст виден. */
  intro: number;
  /** Момент для неподвижного кадра. */
  poster: number;
  create(params: Record<string, Value>, v: Viewport): Scene;
}
