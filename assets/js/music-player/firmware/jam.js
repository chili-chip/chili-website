// Chili Jam in JavaScript: the player's own firmware as WebAssembly, with a card, keys and a screen.
//
//   const jam = await ChiliJam.create({ card: [{ path: '/Music/song.opus', data }] });
//   jam.press('play');
//   jam.tick();                         // every frame and every block of sound
//   const { samples, rate } = jam.render(512);

import createChiliJam from './chili-jam.js';

export const SCREEN_SIZE = 128;
export const KEYS = ['play', 'prev', 'next', 'back', 'heart', 'select'];
export const SONG_FILES = ['.mp3', '.flac', '.opus'];

export class ChiliJam {
  #painted = new Uint16Array(SCREEN_SIZE * SCREEN_SIZE);

  /**
   * `card` is a list of { path, data }, with data as Uint8Array or string.
   * `settings` are names and values of core/settings.hpp, such as { volume: 16 }.
   * `server` answers the sync, see server.js. `module` goes to Emscripten, for example { locateFile }.
   */
  static async create({ card = [], settings = {}, server, module = {} } = {}) {
    const m = await createChiliJam({
      ...module,
      homeServer: (request) => server?.answer(request) ?? new TextEncoder().encode('HTTP/1.1 503 No server\r\nContent-Length: 0\r\n\r\n'),
    });
    m.FS.mkdirTree('/card');
    const jam = new ChiliJam(m);
    card.forEach(({ path, data }) => jam.#write(path, data));
    const text = Object.entries(settings).map(([name, value]) => `${name}=${value}\n`).join('');
    m.ccall('jam_start', null, ['string'], [text]);
    return jam;
  }

  constructor(module) {
    this.m = module;
  }

  /** Lets the player work for a moment. */
  tick() { this.m._jam_tick(); }

  // ---- hardware
  key(name, down) { this.m._jam_key(KEYS.indexOf(name), down ? 1 : 0); }
  /** A short press, as from a finger. */
  press(name) {
    this.key(name, true);
    this.key(name, false);
  }
  /** Clockwise is positive: down in a list, louder while a song plays. */
  wheel(steps) { this.m._jam_wheel(steps); }
  lock(on) { this.m._jam_lock(on ? 1 : 0); }
  plugUsb(on) { this.m._jam_usb(on ? 1 : 0); }
  plugHeadphones(on) { this.m._jam_headphones(on ? 1 : 0); }

  // ---- output
  /** Is the screen lit? It goes dark by itself. */
  get light() { return this.m._jam_light() === 1; }
  /** Paints the screen into an ImageData of 128 x 128. Returns false when nothing changed since the last time. */
  paint({ data }) {
    const at = this.m._jam_screen() >> 1;
    const pixels = this.m.HEAPU16.subarray(at, at + SCREEN_SIZE * SCREEN_SIZE);
    if (pixels.every((pixel, i) => pixel === this.#painted[i])) return false;
    this.#painted.set(pixels);
    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      const [r, g, b] = [p >> 11, (p >> 5) & 63, p & 31];
      data[i * 4] = (r << 3) | (r >> 2);
      data[i * 4 + 1] = (g << 2) | (g >> 4);
      data[i * 4 + 2] = (b << 3) | (b >> 2);
      data[i * 4 + 3] = 255;
    }
    return true;
  }
  /** Up to 1024 frames of interleaved stereo from -1 to 1. The rate follows the song. */
  render(frames) {
    const rate = this.m._jam_rate();
    const at = this.m._jam_render(frames) >> 2;
    return { samples: this.m.HEAPF32.slice(at, at + frames * 2), rate };
  }

  // ---- what is going on
  get playing() { return this.m._jam_playing() === 1; }
  get title() { return this.m.UTF8ToString(this.m._jam_title()); }
  get volume() { return this.m._jam_volume(); }
  get songs() { return this.m._jam_songs(); }
  get bluetooth() { return this.m._jam_bluetooth() === 1; }

  // ---- the USB drive
  /** True while the card shows up on the computer. Only then may files be copied. */
  get drive() { return this.m._jam_drive() === 1; }
  /** Copies a file to the card, like dragging it onto the drive. */
  copy(path, data) {
    if (!this.drive) throw new Error('The player is not a USB drive now');
    this.#write(path, data);
  }
  eject() { this.m._jam_eject(); }

  #write(path, data) {
    const file = `/card${path}`;
    this.m.FS.mkdirTree(file.slice(0, file.lastIndexOf('/')));
    this.m.FS.writeFile(file, data);
  }
}
