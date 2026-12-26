import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPace } from '../src/pace.ts';

/** Frames drawn in ten seconds on a screen of this refresh rate, with up to `jitter` ms of noise, per second. */
function rate(hz, jitter = 0) {
  const due = createPace(16);
  let drawn = 0;
  for (let index = 0; index < hz * 10; index++) if (due(1000 + index * 1000 / hz + Math.sin(index * 7) * jitter)) drawn++;
  return drawn / 10;
}

test('screens up to 60 Hz lose no frames, even when refreshes arrive unevenly', () => {
  for (const hz of [30, 50, 59.94, 60, 60.1]) for (const jitter of [0, .4]) assert.ok(rate(hz, jitter) >= hz - .2, `${hz} Hz: ${rate(hz, jitter)}`);
});

test('faster screens are held near 60 frames a second', () => {
  for (const hz of [75, 90, 120, 144, 165, 240, 360]) assert.ok(rate(hz) >= 60 && rate(hz) <= 63, `${hz} Hz: ${rate(hz)}`);
});

test('after a pause it draws at once and does not rush to catch up', () => {
  const due = createPace(16);
  assert.equal(due(0), true);
  assert.equal(due(60_000), true);
  assert.equal(due(60_004), false);
  assert.equal(due(60_016), true);
});
