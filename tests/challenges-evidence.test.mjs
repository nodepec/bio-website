import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cases } from '../challenges/data.js';
const original = JSON.parse(await readFile(new URL('./fixtures/challenges-evidence.json', import.meta.url), 'utf8'));
const plain = html => html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

test('every original ciphertext, coordinate, clue and hint survives the redesign unchanged', () => {
  assert.deepEqual(cases.map(file => file.chapters.length), [8, 16, 3]);
  assert.equal(cases.flatMap(file => file.chapters).reduce((count, chapter) => count + chapter.hints.length, 0), 39);
  for (const expected of original) {
    const chapter = cases.find(file => file.id === expected.caseId).chapters.find(chapter => chapter.id === expected.chapter);
    const payloads = [...chapter.body.matchAll(/<(pre|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(item => plain(item[2]));
    assert.deepEqual(payloads, expected.payloads, expected.caseId + '/' + expected.chapter);
    assert.deepEqual(chapter.hints.map(plain), expected.hints);
    assert.equal(chapter.body.includes('<details'), false, 'hints remain behind explicit reveal controls');
  }
});
