import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Power } from './power.js';
import { FORMAT, PANEL, fit, toRgba } from './screen.js';

test('128 x 128 fills the height of the 2.0" panel, centred with bars, like the ST7789 driver', () => {
  assert.deepEqual(PANEL, { width: 320, height: 240 });
  assert.deepEqual(fit(128, 128), { x: 40, y: 0, width: 240, height: 240 });
});

test('a 4:3 game fills the whole panel', () => {
  assert.deepEqual(fit(160, 120), { x: 0, y: 0, width: 320, height: 240 });
  assert.deepEqual(fit(320, 240), { x: 0, y: 0, width: 320, height: 240 });
});

test('RGB, RGB565 and paletted pixels become RGBA', () => {
  const out = new Uint8ClampedArray(4);
  toRgba(new Uint8Array([10, 20, 30]), 0, 1, FORMAT.RGB, 0, out);
  assert.deepEqual([...out], [10, 20, 30, 255]);

  // pure red in RGB565, little endian
  toRgba(new Uint8Array([0x00, 0xf8]), 0, 1, FORMAT.RGB565, 0, out);
  assert.deepEqual([...out], [255, 0, 0, 255]);

  // index 1 into a palette of RGBA pens at byte 4
  const heap = new Uint8Array([1, 0, 0, 0, 0, 0, 0, 0, 7, 8, 9, 255]);
  toRgba(heap, 0, 1, FORMAT.P, 4, out);
  assert.deepEqual([...out], [7, 8, 9, 255]);
});

test('holding Start for 2 s sleeps, holding it for 1 s wakes', () => {
  const power = new Power();
  assert.equal(power.update(0, true), null);
  assert.equal(power.update(1999, true), null);
  assert.equal(power.update(2000, true), 'sleep');
  assert.ok(power.asleep);

  // still held from the hold to sleep: doesn't wake
  assert.equal(power.update(4000, true), null);
  assert.equal(power.update(4100, false), null);
  assert.equal(power.update(5000, true), null);
  assert.equal(power.update(5999, true), null);
  assert.equal(power.update(6000, true), 'wake');
  assert.ok(!power.asleep);

  // the hold that woke it doesn't count towards sleeping again
  assert.equal(power.update(9000, true), null);
  assert.equal(power.update(9100, false), null);
});

test('a short press of Start does nothing', () => {
  const power = new Power();
  power.update(0, true);
  assert.equal(power.update(500, false), null);
  assert.equal(power.update(3000, false), null);
  assert.ok(!power.asleep);
});
