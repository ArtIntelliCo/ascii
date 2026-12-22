import { parseCall, formatCall, type Specs } from '../src/card/call';
import { encodeCard, decodeCard } from '../src/card/link';
import { cleanText } from '../src/card/text';

const specs: Specs = {
  tree: {
    text: { type: 'text', max: 120 },
    look: { type: 'choice', options: ['original', 'dots'], default: 'original' },
    candles: { type: 'int', min: 1, max: 100, default: 5 },
  },
};
const ok = (s: string) => { const r = parseCall(s, specs); if (!r.ok) throw new Error(r.code); return r.call; };
const code = (s: string) => { const r = parseCall(s, specs); return r.ok ? 'ok' : r.code; };

test('принимает обычную запись', () => {
  expect(ok(`tree({ text: "Катя" })`).params.text).toBe('Катя');
  expect(ok(`tree({text:'Катя',});`).params.text).toBe('Катя');
  expect(ok('tree()').params).toEqual({});
  expect(ok('tree({ candles: 30, look: "dots" })').params).toEqual({ candles: 30, look: 'dots' });
});

test.each([
  ['alert(1)', 'unknown-scene'], ['constructor()', 'unknown-scene'],
  ['tree({ text: fetch("/x") })', 'syntax'], ['tree(); alert(1)', 'syntax'],
  ['tree({ text: `a${1}` })', 'syntax'], ['tree({ ["text"]: "a" })', 'syntax'],
  ['tree({ text: "a" ', 'syntax'], ['', 'syntax'],
  ['tree({ __proto__: "a" })', 'unknown-param'], ['tree({ text: 5 })', 'bad-value'],
  ['tree({ look: "neon" })', 'bad-value'], ['tree({ candles: 2.5 })', 'bad-value'], ['tree({ candles: 101 })', 'bad-value'],
])('отклоняет %s', (src, expected) => expect(code(src)).toBe(expected));

test('показывает место ошибки', () => {
  expect(parseCall('tree({ text: ? })', specs)).toEqual({ ok: false, code: 'syntax', pos: 13 });
});

const nasty = `Д'Артаньян "hi" \\ </script>\nстрока 2 ñ й`;
test('текст переживает печать, разбор и ссылку', () => {
  const call = { scene: 'tree', params: { text: nasty } };
  expect(ok(formatCall(call))).toEqual(call);
  expect(decodeCard(encodeCard(call), specs)).toEqual({ ok: true, call });
  expect(encodeCard(call)).toMatch(/^#c=1\.[A-Za-z0-9_-]+$/);
  expect(formatCall({ scene: 'tree', params: {} })).toBe('tree()');
});

test('хвост от мессенджера отбрасывается, обрезанная ссылка — ошибка', () => {
  const h = encodeCard({ scene: 'tree', params: { text: 'Катя, с Новым годом!' } });
  for (const tail of ['.', ')', '%20', '&utm_source=x']) expect(decodeCard(h + tail, specs)?.ok).toBe(true);
  expect(decodeCard(h.slice(0, -8), specs)?.ok).toBe(false);
  expect(decodeCard('#c=9.abc', specs)?.ok).toBe(false);
  expect(decodeCard('#c=', specs)?.ok).toBe(false);
  expect(decodeCard('', specs)).toBeNull();
});

test('эмодзи и длина', () => {
  expect(cleanText('Привет 🎄!')).toEqual({ text: 'Привет !', removedEmoji: true, cut: false });
  expect(cleanText('👩‍👩‍👧 🇺🇦 5️⃣').text).toBe('  ');
  const long = cleanText('й'.normalize('NFD').repeat(130));
  expect(long).toEqual({ text: 'й'.repeat(120), removedEmoji: false, cut: true });
  expect(cleanText('2026').text).toBe('2026');
});
