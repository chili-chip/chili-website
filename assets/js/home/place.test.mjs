import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeAt } from './place.js';

const VIEW = 900;
const slot = (y, height = 400) => ({ x: 100, y, height, pose: { x: 0, y: 0, z: 0 } });

test('stays in the first place at the top of the page and in the last one at the end', () => {
  assert.equal(placeAt([slot(600), slot(1400)], VIEW).y, 600);
  assert.equal(placeAt([slot(-900), slot(-100)], VIEW).y, -100);
});

test('flies between two places that are close', () => {
  const start = placeAt([slot(449, 400), slot(1249, 800)], VIEW);
  assert.ok(Math.abs(start.height - 400) < 1);
  const place = placeAt([slot(185, 400), slot(985, 800)], VIEW);
  assert.deepEqual([place.y, place.height], [585, 600]);
  const settled = placeAt([slot(-80, 400), slot(720, 800)], VIEW);
  assert.deepEqual([settled.y, settled.height], [720, 800]);
});

test('does not cross the chapter between two places that are far apart', () => {
  const before = placeAt([slot(-700), slot(1700)], VIEW);
  const after = placeAt([slot(-900), slot(1500)], VIEW);
  assert.equal(before.y, -700);
  assert.equal(after.y, 1500);
  assert.ok(after.arriving > 0.8);
});
