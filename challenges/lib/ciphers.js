function rotate(text, amount) {
  return text.replace(/[a-z]/gi, char => {
    const base = char >= 'a' && char <= 'z' ? 97 : 65;
    return String.fromCharCode(base + ((char.charCodeAt(0) - base + amount) % 26 + 26) % 26);
  });
}

export const methods = {
  rot13: { label: 'ROT13', detail: 'Rotate letters by 13. Numbers and punctuation stay as they are.' },
  rot47: { label: 'ROT47', detail: 'Rotate printable ASCII characters by 47.' },
  hex: { label: 'Hex → text', detail: 'Read hexadecimal byte pairs as UTF-8. Grouping spaces are ignored.' },
  base64: { label: 'Base64 → text', detail: 'Decode standard or URL-safe Base64 into UTF-8 text.' },
  caesar: { label: 'Caesar decrypt', detail: 'Shift letters backwards by the number you enter.' },
  vigenere: { label: 'Vigenère decrypt', detail: 'Repeat an alphabetic key. Punctuation does not advance the key.' },
  railfence: { label: 'Rail fence decrypt', detail: 'Undo a zigzag transposition. Grouping whitespace is ignored.' },
  acrostic: { label: 'First letters', detail: 'Take the first letter of each non-empty line.' },
};

function integer(value, minimum, maximum, label) {
  if (!/^-?\d+$/.test(String(value))) throw new Error(`${label} must be a whole number.`);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum || number > maximum) throw new Error(`${label} must be between ${minimum} and ${maximum}.`);
  return number;
}

export function decode(method, text, parameter = '') {
  if (text.length > 20000) throw new Error('Keep input under 20,000 characters.');
  switch (method) {
    case 'rot13': return rotate(text, 13);
    case 'rot47': return text.replace(/[!-~]/g, char => String.fromCharCode(33 + (char.charCodeAt(0) - 33 + 47) % 94));
    case 'caesar': return rotate(text, -integer(parameter, -999, 999, 'Shift'));
    case 'hex': {
      const compact = text.replace(/\s+/g, '');
      if (!compact) return '';
      if (!/^[\da-f]+$/i.test(compact) || compact.length % 2) throw new Error('Use complete hexadecimal pairs, for example 68 69.');
      const bytes = Uint8Array.from(compact.match(/../g), pair => Number.parseInt(pair, 16));
      try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { throw new Error('These bytes are not valid UTF-8 text. They may be binary data.'); }
    }
    case 'base64': {
      const compact = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
      if (!compact) return '';
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length % 4 === 1) throw new Error('That is not valid Base64.');
      try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(compact), char => char.charCodeAt(0))); }
      catch { throw new Error('Unable to read this Base64 as UTF-8 text.'); }
    }
    case 'vigenere': {
      const key = parameter.replace(/\s+/g, '').toLowerCase();
      if (!/^[a-z]+$/.test(key)) throw new Error('Enter a key containing letters only.');
      let index = 0;
      return text.replace(/[a-z]/gi, char => rotate(char, -(key.charCodeAt(index++ % key.length) - 97)));
    }
    case 'railfence': {
      const rails = integer(parameter, 2, 12, 'Rails');
      const characters = [...text.replace(/\s+/g, '')];
      const pattern = characters.map((_, index) => { const position = index % (2 * rails - 2); return position < rails ? position : 2 * rails - 2 - position; });
      const counts = Array(rails).fill(0);
      pattern.forEach(rail => counts[rail]++);
      let offset = 0;
      const rows = counts.map(count => { const row = characters.slice(offset, offset + count); offset += count; return row; });
      const cursors = Array(rails).fill(0);
      return pattern.map(rail => rows[rail][cursors[rail]++]).join('');
    }
    case 'acrostic': return text.split(/\r?\n/).map(line => line.trim().match(/[a-z]/i)?.[0] ?? '').join('');
    default: throw new Error('Choose a supported tool.');
  }
}
