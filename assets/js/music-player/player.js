// What the player does when a key is pressed. No drawing and no sound, so Node can test it.
import { ALBUMS, TUNES, duration } from './tunes.js';

export const VOLUME_STEPS = 10;
/** Previous restarts the tune after this many seconds. */
const RESTART_AFTER = 3;
const HOME = ['Playing', 'Albums', 'Favourites', 'Sync'];

export class Player {
  screen = 'now';
  cursor = 0;
  album = ALBUMS[0];
  track = 0;
  playing = false;
  position = 0;
  volume = 6;
  liked = new Set();
  locked = false;

  get tune() {
    return TUNES[this.track];
  }

  /** Rows of the current list, or null on Playing and Sync. */
  get rows() {
    switch (this.screen) {
      case 'home':
        return HOME.map((label) => ({ label }));
      case 'albums':
        return ALBUMS.map((album) => ({ label: album.title, album }));
      case 'album':
        return this.#tracks((tune) => tune.album === this.album.id);
      case 'liked':
        return this.#tracks((tune, track) => this.liked.has(track));
      default:
        return null;
    }
  }

  press(key) {
    if (key === 'hold') {
      this.locked = !this.locked;
      return;
    }
    if (this.locked) {
      return;
    }
    switch (key) {
      case 'play':
        this.playing = !this.playing;
        break;
      case 'next':
        this.#start(this.track + 1);
        break;
      case 'prev':
        this.#start(this.position > RESTART_AFTER ? this.track : this.track - 1);
        break;
      case 'heart':
        if (!this.liked.delete(this.track)) {
          this.liked.add(this.track);
        }
        this.cursor = Math.min(this.cursor, Math.max(0, (this.rows?.length ?? 1) - 1));
        break;
      case 'up':
        this.#wheel(-1);
        break;
      case 'down':
        this.#wheel(1);
        break;
      case 'back':
        this.#back();
        break;
      case 'select':
        this.#select();
        break;
    }
  }

  show(screen, cursor = 0) {
    this.screen = screen;
    this.cursor = cursor;
  }

  /** Move time on by `seconds`. The next tune starts when one ends. */
  tick(seconds) {
    if (!this.playing) {
      return;
    }
    this.position += seconds;
    if (this.position >= duration(this.tune)) {
      this.#start(this.track + 1);
    }
  }

  #tracks(match) {
    return TUNES.map((tune, track) => ({ label: tune.title, track })).filter(({ track }) =>
      match(TUNES[track], track),
    );
  }

  #start(track) {
    this.track = (track + TUNES.length) % TUNES.length;
    this.position = 0;
  }

  #wheel(step) {
    if (this.rows) {
      this.cursor = Math.max(0, Math.min(this.rows.length - 1, this.cursor + step));
    } else if (this.screen === 'now') {
      // Up is louder
      this.volume = Math.max(0, Math.min(VOLUME_STEPS, this.volume - step));
    }
  }

  #back() {
    if (this.screen === 'album') {
      this.show('albums', ALBUMS.indexOf(this.album));
    } else if (this.screen === 'home') {
      this.show('now');
    } else {
      this.show('home', { now: 0, albums: 1, liked: 2, sync: 3 }[this.screen]);
    }
  }

  #select() {
    const row = this.rows?.[this.cursor];
    if (this.screen === 'home') {
      this.show(['now', 'albums', 'liked', 'sync'][this.cursor]);
    } else if (row?.album) {
      this.album = row.album;
      this.show('album');
    } else if (row) {
      this.#start(row.track);
      this.playing = true;
      this.show('now');
    }
  }
}
