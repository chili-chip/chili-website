// Visit statistics (Cloudflare Web Analytics) run only after the visitor says yes.
// Cloudflare must not add the script itself: see README "Visit statistics".

export const KEY = 'chili.analytics-consent';
export const BEACON_URL = 'https://static.cloudflareinsights.com/beacon.min.js';
// Public id of the chilichip.eu site in Cloudflare Web Analytics; it is in the page anyway.
const BEACON_TOKEN = 'b586862ae9344c17bed57881456c1b2c';
const HOSTS = ['chilichip.eu', 'www.chilichip.eu'];
const VALID_MS = 183 * 24 * 60 * 60 * 1000; // ask again after about six months

export class Consent {
  constructor({ hostname, storage, load, reload, now = Date.now }) {
    Object.assign(this, { storage, load, reload, now });
    this.available = HOSTS.includes(hostname); // not on previews or localhost
    this.loaded = false;
    this.choice = this.#read();
  }

  /** Loads the script after an earlier yes. Returns true when the visitor must be asked. */
  start() {
    if (this.choice === 'allowed') this.#count();
    return this.available && this.choice === null;
  }

  allow() {
    this.#save('allowed');
    this.#count();
  }

  refuse() {
    this.#save('refused');
    if (this.loaded) this.reload();
  }

  #count() {
    if (!this.available || this.loaded) return;
    this.loaded = true;
    this.load(BEACON_URL, BEACON_TOKEN);
  }

  #save(choice) {
    this.choice = choice;
    try {
      this.storage.setItem(KEY, JSON.stringify({ choice, at: this.now() }));
    } catch {
      // Storage is blocked: the choice holds for this page and the next one asks again.
    }
  }

  #read() {
    try {
      const { choice, at } = JSON.parse(this.storage.getItem(KEY));
      return ['allowed', 'refused'].includes(choice) && this.now() - at < VALID_MS ? choice : null;
    } catch {
      return null;
    }
  }
}
