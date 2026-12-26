import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRipples, MAX_RIPPLES } from '../src/ripples.ts';

const read = (ripples, now, ratio = 1) => {
  const data = new Float32Array(MAX_RIPPLES * 3);
  const count = ripples.write(data, now, ratio);
  return Array.from({ length: count }, (_, slot) => [...data.slice(slot * 3, slot * 3 + 3)]);
};

test('each click is its own ripple, and a new one changes none of the others', () => {
  const ripples = createRipples();
  const first = ripples.add(10, 20, 0);
  const before = read(ripples, 500);
  ripples.add(300, 40, 500);
  ripples.add(50, 60, 500);
  assert.deepEqual(read(ripples, 500), [...before, [300, 40, 0], [50, 60, 0]]);
  assert.equal(ripples.active[0], first, 'the same object, not a copy');
  assert.deepEqual(read(ripples, 1000, 2), [[20, 40, 1240], [600, 80, 620], [100, 120, 620]]);
});

test('a ripple goes only when its own time is up, and its id is never used again', () => {
  const ripples = createRipples();
  ripples.add(1, 1, 0);
  ripples.add(2, 2, 1000);
  assert.equal(read(ripples, 3000).length, 2);
  assert.deepEqual(read(ripples, 3001).map(([x]) => x), [2]);
  assert.equal(read(ripples, 4001).length, 0);
  assert.equal(ripples.active.length, 0, 'nothing is left behind');
  assert.equal(ripples.add(3, 3, 5000).id, 3);
});

test('a full set refuses the new click rather than cutting a running ripple short', () => {
  const ripples = createRipples();
  for (let index = 0; index < MAX_RIPPLES; index++) assert.ok(ripples.add(index, 0, index));
  const ids = ripples.active.map(({ id }) => id);
  assert.equal(new Set(ids).size, MAX_RIPPLES);
  assert.equal(ripples.add(0, 0, 100), undefined);
  assert.deepEqual(ripples.active.map(({ id }) => id), ids);
  assert.ok(ripples.add(0, 0, 3001), 'a slot opens as soon as one finishes');
});
