// What the page adds around the real firmware (firmware/, WebAssembly): the starter loops, the pattern grid,
// the record button and shared links. The keys and the wheel go straight to the firmware.
import { KEY, TRACKS } from './firmware/loop.js';

export const STEPS = 16;
const NOTES = '0123456789abcdefghijklmnopqrstuvwxyzA'; // 0 to 36 in loops.js

/** Reads a starter loop: 16 characters per track, a note or "-". Returns { tempo, pattern }. */
export const parseLoop = (tempo, tracks) => ({
  tempo,
  pattern: tracks.map((steps) => [...steps].map((char) => (char === '-' ? null : NOTES.indexOf(char)))),
});

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** The whole project (16 patterns, sounds and settings, not the samples) as text for a link. */
export async function shareText(loop) {
  const bytes = await pipe(loop.save(), new CompressionStream('deflate-raw'));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** The .loop file in a shared text, or null. The firmware checks what is in it. */
export async function readShared(text) {
  if (!text || text.length > 8000) {
    return null;
  }
  try {
    const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
    return await pipe(bytes, new DecompressionStream('deflate-raw'));
  } catch {
    return null;
  }
}

export class Toy {
  #loop;

  constructor(loop) {
    this.#loop = loop;
  }

  /** Replace the pattern that plays now. */
  load({ tempo, pattern }) {
    this.#loop.tempo = tempo;
    this.#loop.setPattern(pattern.map((steps) => steps.map(() => null))); // or old accents and repeats stay
    this.#loop.setPattern(pattern);
  }

  /** Fill a track, but only while the visitor has left it empty. */
  addTrack(track, steps) {
    const pattern = this.#loop.getPattern();
    if (pattern[track].every((note) => note === null)) {
      pattern[track] = steps;
      this.#loop.setPattern(pattern);
    }
  }

  /** The wheel sets the volume while it is held in. */
  turnUp(clicks) {
    this.#loop.wheelPush(true);
    this.#loop.wheel(clicks);
    this.#loop.wheelPush(false);
  }

  /** Put a track on the keys without a sound, ready to set its steps. */
  select(track) {
    if (this.#loop.live) {
      this.#loop.press(KEY.WRITE);
    }
    this.#loop.track = track;
  }

  toggle(track, step) {
    this.select(track);
    this.#loop.press(step);
  }
}
