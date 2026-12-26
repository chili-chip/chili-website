// The virtual player: the real firmware with our tunes on its card, and the things a visitor can do around it.
import { ChiliJam, SONG_FILES } from './firmware/jam.js';
import { HomeServer } from './firmware/server.js';

const ARTIST = 'chilichip';
const ON_CARD = [
  { id: 'tide', title: 'Low tide', songs: ['Low tide', 'Crab walk'] },
  { id: 'bus', title: 'Night bus', songs: ['Night bus', 'Last stop'] },
];
/** This one is only on the music server, so the first sync has something to fetch. */
const AT_HOME = [{ id: 'moon', title: 'Moon room', songs: ['Moon room', 'Soft landing'] }];
const SETTINGS = { ...HomeServer.settings, volume: 16, screen_seconds: 60 };
/** Between two steps that the page does for the visitor, so they can be followed. */
const STEP_MS = 180;
const TIMEOUT_MS = 15000;

/**
 * `load(path)` gives the bytes of a file in static/music-player/.
 * `onKey(name, down)`, `onWheel(steps)` and `onSwitch(name, on)` hear about every input, also those of sync() and addMusic().
 */
export async function createDemo({ load, module, wait = sleep, onKey = () => {}, onWheel = () => {}, onSwitch = () => {} }) {
  const read = (albums) => Promise.all(albums.map(async ({ id, title, songs }) => ({
    title,
    artist: ARTIST,
    cover: await load(`${id}/cover.jpg`),
    songs: await Promise.all(songs.map(async (name, i) => ({ title: name, data: await load(`${id}/${i + 1}.opus`) }))),
  })));
  const [card, home] = await Promise.all([read(ON_CARD), read(AT_HOME)]);

  const files = card.flatMap(({ title, cover, songs }) => [
    { path: `/Music/${title}/cover.jpg`, data: cover },
    ...songs.map((song, i) => ({ path: `/Music/${title}/0${i + 1} ${song.title}.opus`, data: song.data })),
  ]);
  const songs = files.map(({ path }) => path).filter((path) => path.endsWith('.opus'));
  const list = (paths) => paths.map((path) => `${path}\n`).join('');
  const jam = await ChiliJam.create({
    module,
    settings: SETTINGS,
    server: new HomeServer(home),
    card: [
      ...files,
      { path: '/Playlists/Last bus home.m3u8', data: list([...songs].reverse()) },
      // Where the player stopped last time, so it starts with a song on the screen
      { path: '/.chilijam/queue.m3u8', data: list(songs) },
      { path: '/.chilijam/place.txt', data: `${songs[0]}\n0\n` },
    ],
  });

  const key = (name, down) => {
    jam.key(name, down);
    onKey(name, down);
  };
  const wheel = (steps) => {
    jam.wheel(steps);
    onWheel(steps);
  };
  const switches = { lock: false, usb: false, headphones: true };
  const turn = (name, on) => {
    switches[name] = on;
    ({ lock: () => jam.lock(on), usb: () => jam.plugUsb(on), headphones: () => jam.plugHeadphones(on) })[name]();
    onSwitch(name, on);
  };
  const press = async (name) => {
    key(name, true);
    await wait(60);
    key(name, false);
    await wait(STEP_MS);
  };
  /** Goes to the home screen and opens a row, counted from the end. */
  const openFromEnd = async (row) => {
    for (let i = 0; i < 6; i++) { // more than the menus are deep; Back does nothing at home
      await press('back');
    }
    wheel(20);
    await wait(STEP_MS * 2);
    for (let i = 1; i < row; i++) {
      wheel(-1);
      await wait(STEP_MS);
    }
    await press('select');
  };
  const until = async (done) => {
    for (let waited = 0; !done(); waited += 50) {
      if (waited > TIMEOUT_MS) {
        throw new Error('The player did not get there. Is it locked?');
      }
      await wait(50);
    }
  };

  return {
    jam,
    key,
    wheel,
    press,
    switches,
    turn,
    /** Home, Sync: the last row but one, above Settings. */
    async sync() {
      turn('lock', false);
      turn('usb', false);
      await openFromEnd(2);
    },
    /** Copies the visitor's own files as they would: plug in the cable, choose USB drive, copy, eject. */
    async addMusic(chosen) {
      const music = chosen.filter(({ name }) => SONG_FILES.some((ending) => name.toLowerCase().endsWith(ending)));
      if (!music.length) {
        return 0;
      }
      const before = jam.songs;
      turn('lock', false);
      turn('usb', true);
      await wait(STEP_MS * 2);
      await openFromEnd(2);
      await until(() => jam.drive);
      for (const file of music) {
        jam.copy(`/Music/${file.name.replaceAll('/', '_')}`, new Uint8Array(await file.arrayBuffer()));
      }
      jam.eject();
      await until(() => jam.songs > 0 && !jam.drive);
      await wait(STEP_MS * 4);
      turn('usb', false);
      return jam.songs - before;
    },
  };
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
