// The console has no power switch: hold Start for 2 s to sleep and for 1 s to wake.
// The same timing as sleep_logic.hpp in 32blit-sdk. Waking starts the OS again, as on the console.

const HOLD_TO_SLEEP_MS = 2000;
const HOLD_TO_WAKE_MS = 1000;

export class Power {
  asleep = false;
  #armed = true; // Start was let go since the last sleep or wake
  #since = null; // when Start went down

  /** Call every frame. Returns 'sleep' or 'wake' when that happens. */
  update(now, startDown) {
    if (!startDown) {
      this.#armed = true;
      this.#since = null;
      return null;
    }
    if (!this.#armed) {
      return null;
    }
    this.#since ??= now;
    if (now - this.#since < (this.asleep ? HOLD_TO_WAKE_MS : HOLD_TO_SLEEP_MS)) {
      return null;
    }
    this.asleep = !this.asleep;
    this.#armed = false;
    this.#since = null;
    return this.asleep ? 'sleep' : 'wake';
  }
}
