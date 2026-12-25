import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matches } from '../src/palette.ts';

test('palette search matches every term in any order and ignores case and padding', () => {
  const haystack = 'theme: ice appearance colour color';
  assert.equal(matches(haystack, ''), true);
  assert.equal(matches(haystack, '   '), true);
  assert.equal(matches(haystack, 'ICE'), true);
  assert.equal(matches(haystack, '  appearance   ice '), true);
  assert.equal(matches(haystack, 'ice cobalt'), false);
  assert.equal(matches('open profile page', 'prof pa'), true);
  assert.equal(matches('github github.com/nodepec link', 'nodepec'), true);
  assert.equal(matches('python tools source', 'th'), false);
});
