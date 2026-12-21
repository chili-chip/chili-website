// The toy on the page: the real firmware (firmware/, WebAssembly) plus what the page needs around it.
// Everything goes through the keys and the wheel where that is possible, so the page behaves like the device.
import { KEY, TRACKS } from './firmware/loop.js';

export const STEPS = 16;
export const TEMPO = { min: 60, max: 200 };
const NOTES = '0123456789abcdefghijklmnopqrstuvwxyzA'; // 0 to 36 in a shared link
const LINK = new RegExp(`^(\\d{2,3})\\.([0-9a-zA-]{${TRACKS.length * STEPS}})$`);
const TEMPO_BYTE = 12; // in a .loop file

/**
 * Reads a loop from its text form: tempo, then 16 characters per track, a note or "-".
 * Returns { tempo, pattern }, or null when the text is not a loop.
 */
export function parseLoop(text) {
  const [, tempo, steps] = LINK.exec(text) ?? [];
  if (!steps) {
    return null;
  }
  return {
    tempo: Math.min(TEMPO.max, Math.max(TEMPO.min, Number(tempo))),
    pattern: TRACKS.map((_, track) =>
      [...steps.slice(track * STEPS, (track + 1) * STEPS)].map((char) => (char === '-' ? null : NOTES.indexOf(char))),
    ),
  };
}

export const loopText = ({ tempo, pattern }) =>
  `${tempo}.${pattern.flat().map((note) => (note === null ? '-' : NOTES[note])).join('')}`;

export class Toy {
  #loop;
  #shift = false;

  constructor(loop) {
    this.#loop = loop;
  }

  get playing() {
    return this.#loop.playing;
  }

  get track() {
    return this.#loop.track;
  }

  get step() {
    return this.playing ? this.#loop.step : -1;
  }

  get pattern() {
    return this.#loop.getPattern();
  }

  get shift() {
    return this.#shift;
  }

  /** WRITE was tapped: the keys play notes instead of setting steps. */
  get live() {
    return this.#loop.lights()[KEY.WRITE].some(Boolean);
  }

  get tempo() {
    return this.#loop.save()[TEMPO_BYTE];
  }

  set tempo(value) {
    const { shift } = this;
    this.holdShift(true);
    this.#loop.wheel(value - this.tempo);
    this.holdShift(shift);
  }

  load({ tempo, pattern }) {
    this.tempo = tempo;
    this.#loop.setPattern(pattern);
  }

  /** The wheel sets the volume while it is held in. */
  turnUp(clicks) {
    this.#loop.wheelPush(true);
    this.#loop.wheel(clicks);
    this.#loop.wheelPush(false);
  }

  /** Fill a track, but only while the visitor has left it empty. */
  addTrack(track, steps) {
    const { pattern } = this;
    if (pattern[track].every((note) => note === null)) {
      pattern[track] = steps;
      this.#loop.setPattern(pattern);
    }
  }

  holdShift(down) {
    if (down !== this.#shift) {
      this.#shift = down;
      this.#loop.key(KEY.SHIFT, down);
    }
  }

  /** Tap a key by its number, 0 to 19. One finger can't hold SHIFT, so a tap holds it until the next key. */
  tap(key) {
    if (key === KEY.SHIFT) {
      this.holdShift(!this.#shift);
      return;
    }
    this.#loop.press(key);
    this.holdShift(false);
  }

  /** Put a track on the keys, ready to set its steps. */
  select(track) {
    this.holdShift(false);
    if (this.live) {
      this.#loop.press(KEY.WRITE);
    }
    if (track !== this.track) {
      this.#loop.press(KEY.TRACK);
      this.#loop.press(track);
    }
  }

  toggle(track, step) {
    this.select(track);
    this.#loop.press(step);
  }

  /** `amount` from 0 to 1. The device listens to its motion sensor while SHIFT is held. */
  tilt(amount) {
    this.holdShift(amount > 0);
    this.#loop.tilt(amount);
  }

  /** Record like on the device: hold WRITE and a step key on a sample track, let go to stop. */
  record(slot, down) {
    if (down) {
      this.select(TRACKS.indexOf('Sample A'));
      this.#loop.key(KEY.WRITE, true);
      this.#loop.key(slot, true);
    } else {
      this.#loop.key(slot, false);
      this.#loop.key(KEY.WRITE, false);
    }
  }
}
