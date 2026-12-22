import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ChiliLoop, KEY, TRACKS } from './firmware/loop.js';
import { LOOPS } from './loops.js';
import { createResampler } from './microphone.js';
import { builtInSamples } from './samples.js';
import { STEPS, TEMPO, Toy, loopText, parseLoop } from './toy.js';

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
  return { loop, toy, wait };
}
const BASS = TRACKS.indexOf('Bass');
const PADS = TRACKS.indexOf('Sample A');

test('every starter loop is valid and has something on each track', () => {
  for (const [name, { pattern }] of Object.entries(LOOPS)) {
    assert.equal(pattern.length, TRACKS.length);
    pattern.forEach((steps, i) => assert.ok(steps.some((note) => note !== null), `${name}: ${TRACKS[i]}`));
  }
});

test('a shared link brings back the same loop', async () => {
  const { toy } = await setUp();
  toy.load(LOOPS.arcade);
  assert.deepEqual(parseLoop(loopText(toy)), LOOPS.arcade);
});

test('broken links are refused and wild tempos are limited', () => {
  assert.equal(parseLoop(''), null);
  assert.equal(parseLoop('108.<script>'), null);
  assert.equal(parseLoop(loopText(LOOPS.bus).slice(0, -1)), null);
  assert.equal(parseLoop(loopText(LOOPS.bus).replace('108', '999')).tempo, TEMPO.max);
});

test('the grid sets a step on any track, also while playing live', async () => {
  const { toy, wait } = await setUp();
  toy.load(LOOPS.bus);
  toy.tap(KEY.WRITE);
  wait(50);
  assert.equal(toy.live, true);
  toy.toggle(BASS, 1);
  wait(50);
  assert.equal(toy.track, BASS);
  assert.notEqual(toy.pattern[BASS][1], null);
  toy.toggle(BASS, 1);
  assert.equal(toy.pattern[BASS][1], null);
});

test('scrolling adds a track, but never over your own steps', async () => {
  const { toy } = await setUp();
  toy.load({ tempo: 100, pattern: TRACKS.map(() => Array(STEPS).fill(null)) });
  toy.toggle(0, 3);
  const mine = toy.pattern[0];
  toy.addTrack(0, LOOPS.bus.pattern[0]);
  toy.addTrack(1, LOOPS.bus.pattern[1]);
  assert.deepEqual(toy.pattern[0], mine);
  assert.deepEqual(toy.pattern[1], LOOPS.bus.pattern[1]);
});

test('a tap on SHIFT lasts until the next key', async () => {
  const { toy } = await setUp();
  toy.tap(KEY.SHIFT);
  assert.equal(toy.shift, true);
  toy.tap(KEY.WRITE);
  assert.equal(toy.shift, false);
});

test('scrolling to another track is silent', async () => {
  const { toy, wait } = await setUp();
  toy.select(BASS);
  assert.equal(toy.track, BASS);
  assert.equal(wait(300), 0);
});

test('the tempo can be set and leaves SHIFT alone', async () => {
  const { toy } = await setUp();
  toy.tempo = 76;
  assert.equal(toy.tempo, 76);
  toy.tempo = 180;
  assert.equal(toy.tempo, 180);
  assert.equal(toy.shift, false);
});

test('a recording lands in slot 1 and plays on sample track A', async () => {
  const { loop, toy, wait } = await setUp();
  toy.load({ tempo: 100, pattern: TRACKS.map((_, t) => Array.from({ length: STEPS }, () => (t === PADS ? 0 : null))) });
  toy.tap(KEY.PLAY);
  const before = wait(1000);
  toy.tap(KEY.PLAY);
  wait(500);
  toy.record(0, true);
  assert.equal(loop.recording, true);
  loop.microphone(Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i / 12) * 0.5));
  toy.record(0, false);
  assert.equal(loop.recording, false);
  toy.tap(KEY.PLAY);
  assert.ok(wait(1000) > before + 0.1);
});

test('the built-in samples fit their slots', async () => {
  const { loop } = await setUp();
  builtInSamples().forEach((sample, slot) => {
    assert.ok(sample.every(Number.isFinite));
    assert.equal(loop.loadSample(slot, sample), true);
  });
});

test('the microphone is brought to the rate of the toy, without clicks between blocks', () => {
  const resample = createResampler(48000 / 32000);
  const out = [];
  for (let block = 0; block < 30; block++) {
    out.push(...resample(Float32Array.from({ length: 128 }, (_, i) => Math.sin((block * 128 + i) / 20))));
  }
  assert.equal(out.length, 2560);
  assert.ok(out.slice(2).every((value, i) => Math.abs(value - out[i + 1]) < 0.08));
});
