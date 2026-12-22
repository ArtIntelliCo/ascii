import { cleanText } from './text';

export type Value = string | number | boolean;
export interface Call { scene: string; params: Record<string, Value> }
export type ParamSpec =
  | { type: 'text'; max: number }
  | { type: 'choice'; options: readonly string[]; default: string }
  | { type: 'int'; min: number; max: number; default: number };
export type Specs = Record<string, Record<string, ParamSpec>>;
export type CallErrorCode = 'syntax' | 'unknown-scene' | 'unknown-param' | 'bad-value';
export type CallResult = { ok: true; call: Call } | { ok: false; code: CallErrorCode; pos: number };

class CallError extends Error {
  constructor(readonly code: CallErrorCode, readonly pos: number) { super(code); }
}

const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };

function check(spec: ParamSpec, value: Value, pos: number): Value {
  const bad = new CallError('bad-value', pos);
  switch (spec.type) {
    case 'text':
      if (typeof value !== 'string') throw bad;
      return cleanText(value, spec.max).text;
    case 'choice':
      if (typeof value !== 'string' || !spec.options.includes(value)) throw bad;
      return value;
    case 'int':
      if (typeof value !== 'number' || !Number.isInteger(value) || value < spec.min || value > spec.max) throw bad;
      return value;
  }
}

/**
 * Разбирает запись вида `tree({ text: "Катя" })`. Она похожа на JavaScript, но никогда не выполняется:
 * допустимы только известные сцены и строки, числа, true/false. Поэтому чужая ссылка безопасна.
 */
export function parseCall(src: string, specs: Specs): CallResult {
  let i = 0;
  const fail = (code: CallErrorCode, pos = i): never => { throw new CallError(code, pos); };
  const space = () => { while (i < src.length && /\s/.test(src[i]!)) i++; };
  const eat = (ch: string) => { space(); if (src[i] !== ch) return false; i++; return true; };
  const need = (ch: string) => { if (!eat(ch)) fail('syntax'); };
  const match = (re: RegExp) => { space(); re.lastIndex = i; const m = re.exec(src); if (!m) return fail('syntax'); i = re.lastIndex; return m[0]; };
  const name = () => match(/[A-Za-z_$][\w$]*/y);

  const string = (quote: string): string => {
    let out = '';
    i++;
    for (;;) {
      const ch = src[i];
      if (ch === undefined || ch === '\n') return fail('syntax');
      i++;
      if (ch === quote) return out;
      if (ch !== '\\') { out += ch; continue; }
      const e = src[i++];
      if (e === undefined) return fail('syntax');
      if (e !== 'u') { out += ESCAPES[e] ?? e; continue; }
      const hex = /^[0-9a-fA-F]{4}/.exec(src.slice(i, i + 4));
      if (!hex) return fail('syntax');
      out += String.fromCharCode(parseInt(hex[0], 16));
      i += 4;
    }
  };
  const value = (): Value => {
    space();
    const ch = src[i];
    if (ch === '"' || ch === "'") return string(ch);
    const word = match(/true\b|false\b|-?\d+(?:\.\d+)?(?![\w$.])/y);
    return word === 'true' ? true : word === 'false' ? false : Number(word);
  };

  try {
    space();
    const at = i;
    const scene = name();
    need('(');
    if (!Object.hasOwn(specs, scene)) fail('unknown-scene', at);
    const spec = specs[scene]!;
    const params: Record<string, Value> = {};
    if (eat('{')) {
      while (!eat('}')) {
        space();
        const keyAt = i;
        const key = name();
        need(':');
        space();
        const valueAt = i;
        const v = value();
        if (!Object.hasOwn(spec, key)) fail('unknown-param', keyAt);
        params[key] = check(spec[key]!, v, valueAt);
        if (!eat(',')) { need('}'); break; }
      }
    }
    need(')');
    eat(';');
    space();
    if (i < src.length) fail('syntax');
    return { ok: true, call: { scene, params } };
  } catch (e) {
    if (e instanceof CallError) return { ok: false, code: e.code, pos: e.pos };
    throw e;
  }
}

export function formatCall({ scene, params }: Call): string {
  const list = Object.entries(params).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  return list.length ? `${scene}({ ${list.join(', ')} })` : `${scene}()`;
}
