import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { Controls, PIN_AFTER_MS } from './controls.js';
import { ChiliLoop, KEY, TRACKS } from './firmware/loop.js';
import { LOOPS } from './loops.js';
import { builtInSamples } from './samples.js';
import { STEPS, Toy, readShared, shareText } from './toy.js';

// These run against the real firmware, so they also show when a new build changes something the page relies on
const wasmBinary = await readFile(new URL('./firmware/chili-loop.wasm', import.meta.url));
async function setUp() {
  const loop = await ChiliLoop.create({ wasmBinary });
  const toy = new Toy(loop);
  let now = 0;
  const wait = (ms) => {
    let peak = 0;
    for (const end = now + ms; now < end; now += 16) {
      loop.tick(now);
      peak = loop.render(512).reduce((most, value) => Math.max(most, Math.abs(value)), peak);
    }
    return peak;
  };
  wait(100);
  const controls = new Controls((key, down) => loop.key(key, down));
  return { loop, toy, wait, controls };
}
const BASS = TRACKS.indexOf('Bass');

test('every starter loop is valid and has something on each track', () => {
  for (const [name, { pattern }] of Object.entries(LOOPS)) {
    assert.equal(pattern.length, TRACKS.length);
    pattern.forEach((steps, i) => {
      assert.equal(steps.length, STEPS, `${name}: ${TRACKS[i]}`);
      assert.ok(steps.some((note) => note !== null) && steps.every((note) => note === null || (note >= 0 && note <= 36)), `${name}: ${TRACKS[i]}`);
    });
  }
});

test('a shared link brings back the whole project', async () => {
  const { loop, toy, controls } = await setUp();
  toy.load(LOOPS.arcade);
  controls.hold(KEY.SHIFT, true, 'test');
  controls.tap(4); // pattern 5
  controls.hold(KEY.SHIFT, false, 'test');
  toy.toggle(BASS, 2);
  const text = await shareText(loop);
  assert.match(text, /^[\w-]{50,1500}$/);
  const { loop: other } = await setUp();
  assert.equal(other.load(await readShared(text)), true);
  assert.deepEqual(other.save(), loop.save());
});

test('broken links are refused', async () => {
  const { loop } = await setUp();
  for (const text of [null, '', '<script>', 'AAAA', 'A'.repeat(9000), (await shareText(loop)).slice(0, -9)]) {
    const file = await readShared(text);
    assert.ok(file === null || !loop.load(file), String(text));
  }
});

test('the grid sets a step on any track, also while playing live', async () => {
  const { loop, toy, controls } = await setUp();
  toy.load(LOOPS.bus);
  controls.tap(KEY.WRITE);
  assert.equal(loop.live, true);
  toy.toggle(BASS, 1);
  assert.equal(loop.track, BASS);
  assert.notEqual(loop.getPattern()[BASS][1], null);
  toy.toggle(BASS, 1);
  assert.equal(loop.getPattern()[BASS][1], null);
});

test('scrolling adds a track, but never over your own steps', async () => {
  const { loop, toy } = await setUp();
  toy.load({ tempo: 100, pattern: TRACKS.map(() => Array(STEPS).fill(null)) });
  toy.toggle(0, 3);
  const mine = loop.getPattern()[0];
  toy.addTrack(0, LOOPS.bus.pattern[0]);
  toy.addTrack(1, LOOPS.bus.pattern[1]);
  assert.deepEqual(loop.getPattern()[0], mine);
  assert.deepEqual(loop.getPattern()[1], LOOPS.bus.pattern[1]);
});

test('scrolling to another track is silent', async () => {
  const { loop, toy, wait } = await setUp();
  toy.select(BASS);
  assert.equal(loop.track, BASS);
  assert.equal(wait(300), 0);
});

test('a mouse can use SHIFT with another key: a tap keeps it down, the next tap lets go', async () => {
  const { controls } = await setUp();
  controls.touch(KEY.SHIFT, true, 0);
  controls.touch(KEY.SHIFT, false, 80);
  assert.deepEqual(controls.pinned, [KEY.SHIFT]);
  controls.touch(3, true, 500);
  controls.touch(3, false, 600);
  assert.deepEqual(controls.pinned, [KEY.SHIFT]);
  controls.touch(KEY.SHIFT, true, 900);
  assert.equal(controls.isDown(KEY.SHIFT), true);
  controls.touch(KEY.SHIFT, false, 5000);
  assert.equal(controls.isDown(KEY.SHIFT), false);
});

test('WRITE and TRACK stay down only after a rest, and come up after a combination', async () => {
  const { loop, controls } = await setUp();
  controls.touch(KEY.WRITE, true, 0);
  controls.touch(KEY.WRITE, false, 80);
  assert.equal(loop.live, true);
  controls.touch(KEY.TRACK, true, 1000);
  controls.touch(KEY.TRACK, false, 1000 + PIN_AFTER_MS);
  assert.deepEqual(controls.pinned, [KEY.TRACK]);
  controls.touch(KEY.TRACK, true, 3000);
  controls.touch(KEY.TRACK, false, 3100);
  controls.touch(KEY.TRACK, true, 4000);
  controls.touch(5, true, 4200);
  controls.touch(5, false, 4300);
  controls.touch(KEY.TRACK, false, 6000);
  assert.deepEqual(controls.pinned, []);
  assert.equal(loop.track, 5);
});

test('a key held twice comes up once', () => {
  const calls = [];
  const controls = new Controls((key, down) => calls.push([key, down]));
  controls.hold(2, true, 'keyboard');
  controls.touch(2, true, 0);
  controls.hold(2, false, 'keyboard');
  controls.touch(2, false, 10);
  controls.releaseAll();
  assert.deepEqual(calls, [[2, true], [2, false]]);
});

test('letting go of everything ends a recording before WRITE comes up', async () => {
  const { loop, toy, controls } = await setUp();
  toy.select(TRACKS.indexOf('Sample A'));
  controls.hold(KEY.WRITE, true, 'button');
  controls.hold(0, true, 'button');
  assert.equal(loop.recording, true);
  loop.microphone(Float32Array.from({ length: 12000 }, (_, i) => Math.sin(i / 12) * 0.5));
  controls.releaseAll();
  assert.equal(loop.recording, false);
  assert.ok(loop.sampleFrames(0) > 8000);
  assert.equal(loop.live, false);
});

test('the built-in samples fit their slots', async () => {
  const { loop } = await setUp();
  builtInSamples().forEach((sample, slot) => {
    assert.ok(sample.every(Number.isFinite));
    assert.equal(loop.loadSample(slot, sample), true);
  });
});
