import { formatCall, parseCall, type Call, type CallResult, type Specs } from './call';

/** Версия формата в адресе. Новая запись — новый номер; старые обязаны открываться всегда. */
const VERSION = '1';

export function encodeCard(call: Call): string {
  const bytes = new TextEncoder().encode(formatCall(call));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `#c=${VERSION}.${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

/** null — в адресе нет открытки. Лишнее в конце (точка, скобка, метки мессенджера) отбрасываем. */
export function decodeCard(hash: string, specs: Specs): CallResult | null {
  if (!hash.startsWith('#c=')) return null;
  const m = /^#c=(\d+)\.([A-Za-z0-9_-]+)/.exec(hash);
  if (!m || m[1] !== VERSION) return { ok: false, code: 'syntax', pos: 0 };
  try {
    const bin = atob(m[2]!.replace(/-/g, '+').replace(/_/g, '/'));
    const src = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    return parseCall(src, specs);
  } catch {
    return { ok: false, code: 'syntax', pos: 0 };
  }
}
