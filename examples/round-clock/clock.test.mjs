import assert from 'node:assert/strict';
import test from 'node:test';
import { formatClock } from './clock.mjs';

test('formats elapsed seconds across minute boundaries', () => {
  for (const [seconds, expected] of [
    [0, '0:00'],
    [59, '0:59'],
    [60, '1:00'],
    [65, '1:05'],
    [6001, '100:01'],
    [1e21, '16666666666666666666:40'],
  ]) {
    assert.equal(formatClock(seconds), expected);
  }
});

test('rejects negative and fractional seconds', () => {
  for (const seconds of [-1, 0.5, -0.5]) {
    assert.throws(() => formatClock(seconds), RangeError);
  }
});
