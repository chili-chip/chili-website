// Runs the real firmware with the real files of the page, so it also shows when a new build moves a menu.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createDemo } from './demo.js';

const wasmBinary = await readFile(new URL('./firmware/chili-jam.wasm', import.meta.url));
const load = async (path) => new Uint8Array(await readFile(new URL(`../../../static/music-player/${path}`, import.meta.url)));

let now = 0;
performance.now = () => now;

async function setUp() {
  let jam;
  let peak = 0;
  const wait = async (ms) => {
    peak = 0;
    for (const end = now + ms; now < end; now += 10) {
      jam.tick();
      peak = jam.render(480).samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), peak);
    }
    return peak;
  };
  const demo = await createDemo({ load, wait, module: { wasmBinary } });
  jam = demo.jam;
  await wait(300);
  return { ...demo, wait };
}

test('starts with four songs, and play is heard', async () => {
  const { jam, press, wait } = await setUp();
  assert.deepEqual([jam.songs, jam.title, jam.playing], [4, 'Low tide', false]);
  await press('play');
  assert.equal(jam.playing, true);
  const peak = await wait(2000);
  assert.ok(peak > 0.05 && peak <= 1, `peak ${peak}`);
  await press('next');
  assert.equal(jam.title, 'Crab walk');
});

test('the sync button fetches the album from home, also from deep in a menu', async () => {
  const { jam, press, wheel, wait, sync, turn, switches } = await setUp();
  await press('back');
  wheel(1);
  await wait(50);
  await press('select');
  await press('select');
  turn('lock', true);
  await wait(100);
  await sync();
  await wait(6000);
  assert.deepEqual([jam.songs, switches.lock], [6, false]);
});

test('own files land on the card, other files do not', async () => {
  const { jam, addMusic } = await setUp();
  const tune = new File([await load('moon/1.opus')], 'My song.OPUS');
  assert.equal(await addMusic([new File(['x'], 'notes.txt')]), 0);
  assert.equal(await addMusic([tune, new File(['x'], 'notes.txt')]), 1);
  assert.equal(jam.songs, 5);
});
