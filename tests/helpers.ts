import type { Batch } from '../src/engine/batch';

/** Знаки кадра в порядке рисования. */
export const charsOf = (b: Batch): string[] => Array.from({ length: b.count }, (_, i) => b.charAt(i));

export const glyphsOf = (b: Batch, ch: string) =>
  charsOf(b).flatMap((c, i) => (c === ch ? [{ x: b.x[i]!, y: b.y[i]!, size: b.size[i]! }] : []));
