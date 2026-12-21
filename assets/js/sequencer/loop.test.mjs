import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Loop, STEPS, TEMPO, TRACKS, noteName, trackIndex } from './loop.js';
import { LOOPS } from './loops.js';
import { trimSample } from './samples.js';

const press = (loop, ...keys) => keys.map((key) => loop.press(key)).at(-1);

test('every starter loop is valid and has something on each track', () => {
  for (const [name, make] of Object.entries(LOOPS)) {
    const loop = make();
    assert.ok(loop, name);
    assert.equal(loop.steps.length, TRACKS.length);
    loop.steps.forEach((steps, i) => assert.ok(steps.some((note) => note !== null), `${name}: ${TRACKS[i].name}`));
  }
});

test('a shared link brings back the same loop', () => {
  const loop = LOOPS.arcade();
  loop.turn(-1);
  loop.press('shift');
  loop.press('write'); // echo off
  const copy = Loop.parse(String(loop));
  assert.deepEqual([copy.steps, copy.tune, copy.tempo, copy.echo], [loop.steps, loop.tune, 132, false]);
});

test('broken links are refused and wild tempos are limited', () => {
  assert.equal(Loop.parse(''), null);
  assert.equal(Loop.parse('108.1.77777777.<script>'), null);
  assert.equal(Loop.parse(String(LOOPS.bus()).slice(0, -1)), null);
  assert.equal(Loop.parse(String(LOOPS.bus()).replace('108', '999')).tempo, TEMPO.max);
});

test('a step key turns a step on and off again', () => {
  const loop = new Loop();
  assert.deepEqual(press(loop, '5'), { track: 0, note: 0 });
  assert.equal(loop.steps[0][4], 0);
  assert.equal(press(loop, '5'), null);
  assert.equal(loop.steps[0][4], null);
});

test('TRACK and a key picks the track, keys past the last track do nothing', () => {
  const loop = new Loop();
  press(loop, 'track', '16');
  assert.equal(loop.track, 0);
  press(loop, '5');
  assert.equal(loop.current.id, 'bass');
  assert.equal(loop.mode, 'step');
});

test('the wheel retunes the step placed last, and only that one', () => {
  const loop = new Loop();
  loop.select(trackIndex('bass'));
  press(loop, '1', '3');
  loop.turn(1);
  assert.equal(loop.steps[loop.track][2], 6);
  assert.equal(loop.steps[loop.track][0], 5);
  loop.select(trackIndex('lead'));
  loop.turn(1);
  loop.select(trackIndex('bass'));
  loop.turn(-1);
  assert.equal(loop.steps[loop.track][2], 6);
});

test('WRITE records what you play into the running loop', () => {
  const loop = new Loop();
  loop.select(trackIndex('lead'));
  press(loop, 'write');
  assert.deepEqual(loop.press('9', 6), { track: loop.track, note: 8 });
  assert.equal(loop.steps[loop.track][6], null, 'not while stopped');
  press(loop, 'play');
  loop.press('9', 6);
  assert.equal(loop.steps[loop.track][6], 8);
});

test('SHIFT changes the tempo, the echo and clears a track', () => {
  const loop = LOOPS.bus();
  press(loop, 'shift');
  for (let i = 0; i < 50; i++) {
    loop.turn(1);
  }
  assert.equal(loop.tempo, TEMPO.max);
  press(loop, 'track');
  assert.ok(loop.steps[0].every((note) => note === null));
  assert.equal(loop.shift, false);
});

test('changing a silent track lets you hear it', () => {
  const loop = LOOPS.bus();
  loop.muted.add(1);
  loop.toggle(1, 0);
  assert.equal(loop.muted.has(1), false);
});

test('there is a light for all 20 keys', () => {
  const loop = LOOPS.bus();
  for (const mode of ['step', 'write', 'track']) {
    loop.mode = mode;
    const lights = loop.lights(3);
    assert.equal(Object.keys(lights).length, STEPS + 4);
    assert.ok(Object.values(lights).every((light) => light === null || /^#[0-9a-f]{6}$/.test(light)));
  }
});

test('notes have names, sample pads have slot numbers', () => {
  const name = (id, note) => noteName(TRACKS[trackIndex(id)], note);
  assert.equal(name('lead', 0), 'C4');
  assert.equal(name('bass', 6), 'D#3');
  assert.equal(name('pads', 2), '3');
  assert.equal(name('kick', 0), '');
});

test('a recording is trimmed and evened out, silence is refused', () => {
  const rate = 1000;
  const take = new Float32Array(1000);
  take.fill(0.2, 400, 600);
  const sample = trimSample(take, rate);
  assert.ok(sample.length >= 200 && sample.length < 300, String(sample.length));
  assert.ok(Math.abs(Math.max(...sample) - 0.9) < 0.01);
  assert.equal(trimSample(new Float32Array(1000).fill(0.001), rate), null);
});
