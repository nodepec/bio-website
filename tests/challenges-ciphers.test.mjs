import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../challenges/lib/ciphers.js';

test('ROT13 and ROT47 decode the supplied intercepts without modifying non-cipher characters', () => {
  assert.equal(decode('rot13', 'That intersection has its cynpr'), 'Gung vagrefrpgvba unf vgf place');
  assert.equal(decode('rot47', 'E96 DEC66E G:6H 96C6 :D 8C62E'), 'the street view here is great');
  assert.equal(decode('rot13', decode('rot13', 'Mixed 123!?')), 'Mixed 123!?');
});

test('hex and Base64 support UTF-8 and reject malformed or binary text', () => {
  assert.equal(decode('hex', '68 69 20 e2 86 92'), 'hi →');
  assert.equal(decode('base64', 'aGVsbG8='), 'hello');
  assert.equal(decode('hex', '37 32 20 68 6f 75 72 73'), '72 hours');
  for (const text of ['f', 'zz', 'ff']) assert.throws(() => decode('hex', text));
  for (const text of ['a', '%%%', '====']) assert.throws(() => decode('base64', text));
});

test('Caesar and Vigenère preserve case, spacing, and punctuation', () => {
  assert.equal(decode('caesar', 'Khoor, Zruog!', '3'), 'Hello, World!');
  assert.equal(decode('caesar', 'Hello', '-26'), 'Hello');
  assert.equal(decode('vigenere', 'Lxfopv ef Rnhr!', 'LEMON'), 'Attack at Dawn!');
  assert.throws(() => decode('vigenere', 'text', '123'));
  assert.throws(() => decode('caesar', 'text', '1.5'));
});

test('rail-fence decryption handles grouped ciphertext and different rail counts', () => {
  assert.equal(decode('railfence', 'HLO EL', '2'), 'HELLO');
  assert.equal(decode('railfence', 'WECRLTEERDSOEEFEAOCAIVDEN', '3'), 'WEAREDISCOVEREDFLEEATONCE');
  assert.equal(decode('railfence', 'ABC', '12'), 'ABC');
  assert.throws(() => decode('railfence', 'text', '1'));
});

test('first-letter extraction preserves the actual original acrostic, not an invented solution', () => {
  assert.equal(decode('acrostic', 'Service trucks\nAll crews\nForklifts operate\nEvery dock\nHatches secured'), 'SAFEH');
  assert.equal(decode('acrostic', ' First\n\n Second'), 'FS');
  assert.throws(() => decode('unknown', 'text'));
  assert.throws(() => decode('rot13', 'a'.repeat(20001)));
});
