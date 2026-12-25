/** Byte-level tools behind the shell's decoding commands. No DOM, no dependencies. */
export type Bytes = Uint8Array<ArrayBuffer>;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const encode = (text: string): Bytes => encoder.encode(text);
export const decode = (bytes: Bytes): string => decoder.decode(bytes);

export function toBase64(bytes: Bytes): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text: string): Bytes {
  const clean = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  try { return Uint8Array.from(atob(clean), char => char.charCodeAt(0)); }
  catch { throw new Error('invalid input'); }
}

const hexByte = (byte: number) => byte.toString(16).padStart(2, '0');
export const toHex = (bytes: Bytes): string => Array.from(bytes, hexByte).join('');

export function fromHex(text: string): Bytes {
  const clean = text.replace(/\s+/g, '');
  if (clean.length % 2 || /[^\da-f]/i.test(clean)) throw new Error('invalid hex');
  return Uint8Array.from(clean.match(/../g) ?? [], pair => Number.parseInt(pair, 16));
}

/** `xxd` layout: offset, eight byte pairs, printable text. */
export function hexDump(bytes: Bytes): string {
  const lines: string[] = [];
  for (let at = 0; at < bytes.length; at += 16) {
    const row = bytes.subarray(at, at + 16);
    const pairs = (toHex(row).match(/.{1,4}/g) ?? []).join(' ');
    const text = Array.from(row, byte => byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '.').join('');
    lines.push(`${at.toString(16).padStart(8, '0')}: ${pairs.padEnd(39)}  ${text}`);
  }
  return lines.join('\n');
}

export const fromHexDump = (text: string): Bytes =>
  fromHex(text.split('\n').map(line => /^[\da-f]+: (.*?)(?: {2}|$)/i.exec(line)?.[1] ?? '').join(''));

export function rotate(text: string, by = 13): string {
  const shift = ((by % 26) + 26) % 26;
  return text.replace(/[a-z]/gi, char => {
    const base = char <= 'Z' ? 65 : 97;
    return String.fromCharCode((char.charCodeAt(0) - base + shift) % 26 + base);
  });
}

export function xor(bytes: Bytes, key: Bytes): Bytes {
  return bytes.map((byte, index) => byte ^ key[index % key.length]!);
}

export async function sha256(bytes: Bytes): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}
