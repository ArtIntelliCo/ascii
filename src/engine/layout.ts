import { graphemes } from '../card/text';

/** Доли кегля: ширина знака JetBrains Mono и высота строки. */
export const ADVANCE = 0.6;
export const LEADING = 1.3;

export interface TextBox { size: number; lineHeight: number; lines: string[]; width: number; height: number }

function wrap(text: string, perLine: number): { lines: string[]; broken: boolean } {
  const lines: string[] = [];
  let broken = false;
  for (const paragraph of text.split('\n')) {
    let line: string[] = [];
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let w = graphemes(word);
      if (line.length && line.length + 1 + w.length > perLine) { lines.push(line.join('')); line = []; }
      while (w.length > perLine) { broken = true; lines.push(w.slice(0, perLine).join('')); w = w.slice(perLine); }
      line = line.length ? [...line, ' ', ...w] : w;
    }
    lines.push(line.join(''));
  }
  return { lines, broken };
}

/** Самый крупный кегль, при котором весь текст помещается; слова рвём, только если иначе никак. */
export function layoutText(text: string, maxW: number, maxH: number, opt: { min: number; max: number }): TextBox {
  const body = text.trim();
  if (!body) return { size: opt.min, lineHeight: opt.min * LEADING, lines: [], width: 0, height: 0 };
  const attempt = (size: number, mayBreak: boolean): TextBox | null => {
    const perLine = Math.floor(maxW / (size * ADVANCE) + 1e-6);
    if (perLine < 1) return null;
    const { lines, broken } = wrap(body, perLine);
    const height = lines.length * size * LEADING;
    if (height > maxH || (broken && !mayBreak)) return null;
    const width = Math.max(...lines.map((l) => graphemes(l).length)) * size * ADVANCE;
    return { size, lineHeight: size * LEADING, lines, width, height };
  };
  for (let s = opt.max; s >= opt.min; s--) { const b = attempt(s, false); if (b) return b; }
  for (let s = opt.max; s > 1; s--) { const b = attempt(s, true); if (b) return b; }
  return attempt(1, true) ?? { size: 1, lineHeight: LEADING, lines: [body], width: maxW, height: LEADING };
}
