export const MAX_TEXT = 120;

const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;
// Управляющие знаки, кроме перевода строки, и невидимые знаки направления текста.
const INVISIBLE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/** Знаки так, как их видит человек: «й» — один знак, даже если записан двумя кодами. */
export const graphemes = (s: string): string[] => Array.from(segmenter.segment(s), (x) => x.segment);

export interface CleanText { text: string; removedEmoji: boolean; cut: boolean }

export function cleanText(raw: string, max = MAX_TEXT): CleanText {
  const all = graphemes(raw.replace(/\r\n?/g, '\n').replace(INVISIBLE, '').normalize('NFC'));
  const kept = all.filter((g) => !EMOJI.test(g));
  return {
    text: kept.slice(0, max).join(''),
    removedEmoji: kept.length < all.length,
    cut: kept.length > max,
  };
}
