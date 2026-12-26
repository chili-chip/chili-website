import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Player } from './player.js';
import { ALBUMS, TUNES, duration, midi, score } from './tunes.js';

const press = (player, ...keys) => keys.forEach((key) => player.press(key));

test('every bar of every tune is eight eighths long', () => {
  for (const tune of TUNES) {
    for (const part of [tune.a, tune.b]) {
      const bars = part.split('|');
      assert.equal(bars.length, tune.chords.length, tune.title);
      for (const bar of bars) {
        const length = bar.trim().split(/\s+/).reduce((sum, token) => sum + Number(token.split(':')[1]), 0);
        assert.equal(length, 8, `${tune.title}: ${bar}`);
      }
    }
    assert.ok(score(tune).every((event) => event.voice !== 'lead' || event.note > 50));
  }
  assert.equal(midi('A4'), 69);
  assert.equal(midi('Bb4'), midi('A4') + 1);
});

test('every album has tunes', () => {
  for (const album of ALBUMS) {
    assert.ok(TUNES.some((tune) => tune.album === album.id), album.title);
  }
});

test('pick a tune through the menus', () => {
  const player = new Player();
  press(player, 'back', 'down', 'select', 'down', 'select', 'down', 'select');
  assert.equal(player.screen, 'now');
  assert.equal(player.tune.title, 'Last stop');
  assert.ok(player.playing);
});

test('the next tune starts at the end, and the last one wraps round', () => {
  const player = new Player();
  press(player, 'prev', 'play');
  assert.equal(player.track, TUNES.length - 1);
  player.tick(duration(player.tune) + 1);
  assert.equal(player.track, 0);
  assert.equal(player.position, 0);
});

test('previous restarts a tune that has been playing for a while', () => {
  const player = new Player();
  press(player, 'next', 'play');
  player.tick(10);
  press(player, 'prev');
  assert.deepEqual([player.track, player.position], [1, 0]);
  press(player, 'prev');
  assert.equal(player.track, 0);
});

test('the wheel stops at both ends of a list and of the volume', () => {
  const player = new Player();
  for (let i = 0; i < 20; i++) press(player, 'up');
  assert.equal(player.volume, 10);
  for (let i = 0; i < 20; i++) press(player, 'down');
  assert.equal(player.volume, 0);
  press(player, 'back', 'up');
  assert.equal(player.cursor, 0);
  for (let i = 0; i < 9; i++) press(player, 'down');
  assert.equal(player.cursor, player.rows.length - 1);
});

test('an empty Liked list can be opened, and unliking in it keeps the cursor on a row', () => {
  const player = new Player();
  press(player, 'back', 'down', 'down', 'select', 'down', 'select');
  assert.deepEqual([player.screen, player.cursor], ['liked', 0]);
  press(player, 'heart', 'next', 'heart', 'down', 'heart');
  assert.deepEqual([player.rows.length, player.cursor], [1, 0]);
});

test('the lock slider blocks every key but itself', () => {
  const player = new Player();
  press(player, 'hold', 'play', 'next', 'back');
  assert.deepEqual([player.playing, player.track, player.screen], [false, 0, 'now']);
  press(player, 'hold', 'play');
  assert.ok(player.playing);
});
