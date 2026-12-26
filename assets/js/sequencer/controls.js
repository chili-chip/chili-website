// Which keys are down, and who holds them: fingers, the mouse, the computer keyboard and the page's buttons.
// A mouse has one finger, so WRITE, TRACK and SHIFT can stay down by themselves ("pinned") for combinations.
import { KEY } from './firmware/loop.js';

/** Rest on WRITE or TRACK this long, and it stays down when you let go. */
export const PIN_AFTER_MS = 500;
const PINS = [KEY.WRITE, KEY.TRACK, KEY.SHIFT];

export class Controls {
  #holders = new Map(); // key to the set of those that hold it
  #pressed = new Map(); // WRITE, TRACK and SHIFT under a finger: when it went down, and if it did something
  #onKey;

  /** `onKey(key, down)` is called when a key really goes down or up. */
  constructor(onKey) {
    this.#onKey = onKey;
  }

  isDown(key) {
    return this.#holders.has(key);
  }

  get pinned() {
    return PINS.filter((key) => this.#holders.get(key)?.has('pin'));
  }

  hold(key, down, holder) {
    const holders = this.#holders.get(key) ?? new Set();
    const before = holders.size;
    if (down) {
      holders.add(holder);
      this.#holders.set(key, holders);
    } else {
      holders.delete(holder);
      if (!holders.size) {
        this.#holders.delete(key);
      }
    }
    if (Boolean(before) !== Boolean(holders.size)) {
      this.#onKey(key, down);
    }
  }

  /** A finger or the mouse on a key. */
  touch(key, down, now) {
    if (!PINS.includes(key)) {
      this.used();
      this.hold(key, down, 'touch');
      return;
    }
    if (down) {
      const wasPinned = this.pinned.includes(key);
      this.used(); // WRITE held with SHIFT is a combination too
      this.#pressed.set(key, { at: now, used: wasPinned });
      this.hold(key, true, 'touch');
      this.hold(key, false, 'pin');
      return;
    }
    const press = this.#pressed.get(key);
    this.#pressed.delete(key);
    // SHIFT alone does nothing, so a tap is enough to keep it down
    if (press && !press.used && (key === KEY.SHIFT || now - press.at >= PIN_AFTER_MS)) {
      this.hold(key, true, 'pin');
    }
    this.hold(key, false, 'touch');
  }

  /** Something was done while keys were held, so they were a combination and come up with the finger. */
  used() {
    for (const press of this.#pressed.values()) {
      press.used = true;
    }
  }

  tap(key) {
    this.hold(key, true, 'tap');
    this.hold(key, false, 'tap');
  }

  releaseAll() {
    this.#pressed.clear();
    // Step keys first, or letting go of WRITE or SHIFT would change what they mean
    for (const key of [...this.#holders.keys()].sort((a, b) => a - b)) {
      this.#holders.delete(key);
      this.#onKey(key, false);
    }
  }
}
