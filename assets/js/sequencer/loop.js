// What the toy's keys do and what is in the loop. No drawing or sound, so it can be tested.

export const STEPS = 16;
export const TEMPO = { min: 60, max: 200, step: 4 };
const TUNE_LIMIT = 7;

/** `base` is the MIDI note of note 0. Drums have none: the wheel tunes them. Colours are from Sweetie 16. */
export const TRACKS = [
  { id: 'kick', name: 'Kick', colour: '#b13e53' },
  { id: 'snare', name: 'Snare', colour: '#ef7d57' },
  { id: 'hat', name: 'Hat', colour: '#ffcd75' },
  { id: 'clap', name: 'Clap', colour: '#a7f070' },
  { id: 'bass', name: 'Bass', colour: '#41a6f6', base: 36 },
  { id: 'lead', name: 'Lead', colour: '#73eff7', base: 60 },
  { id: 'pads', name: 'Sample A', colour: '#3b5dc9', slots: true },
  { id: 'keys', name: 'Sample B', colour: '#38b764', base: 48 },
];
export const trackIndex = (id) => TRACKS.findIndex((track) => track.id === id);
const isDrum = ({ base, slots }) => base === undefined && !slots;

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALE = [0, 3, 5, 7, 10]; // minor pentatonic: nothing sounds wrong

/** Notes 0 to 15 as semitones above the track's base note. */
export const semitones = (note) => Math.floor(note / SCALE.length) * 12 + SCALE[note % SCALE.length];

/** What the screen and the pattern grid call a step's note: a pitch, or a sample slot. */
export function noteName(track, note) {
  if (track.base === undefined) {
    return track.slots ? String(note + 1) : '';
  }
  const midi = track.base + semitones(note);
  return NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class Loop {
  tempo = 108;
  echo = true;
  /** Per track, 16 notes from 0 to 15, or null for an empty step. */
  steps = TRACKS.map(() => Array(STEPS).fill(null));
  tune = TRACKS.map(() => 0);
  /** Tracks that stay silent until the page has introduced them. */
  muted = new Set();

  track = 0;
  /** 'step', 'write' or 'track' */
  mode = 'step';
  shift = false;
  playing = false;
  #wheelNote = TRACKS.map(({ slots }) => (slots ? 0 : 5));
  #lastStep = null;

  /**
   * Text form, as in a shared link: tempo, echo, tune of each track, then 16 characters per track.
   * A character is the note in hex, or "-" for an empty step. Returns null when the text is not a loop.
   */
  static parse(text) {
    const match = /^(\d{2,3})\.([01])\.([0-9a-e]{8})\.([0-9a-f-]{128})$/.exec(text);
    if (!match) {
      return null;
    }
    const loop = new Loop();
    loop.tempo = clamp(Number(match[1]), TEMPO.min, TEMPO.max);
    loop.echo = match[2] === '1';
    loop.tune = [...match[3]].map((char) => parseInt(char, 16) - TUNE_LIMIT);
    loop.steps = TRACKS.map((_, track) =>
      [...match[4].slice(track * STEPS, (track + 1) * STEPS)].map((char) => (char === '-' ? null : parseInt(char, 16))),
    );
    return loop;
  }

  toString() {
    const tune = this.tune.map((value) => (value + TUNE_LIMIT).toString(16)).join('');
    const steps = this.steps.flat().map((note) => (note === null ? '-' : note.toString(16))).join('');
    return `${this.tempo}.${this.echo ? 1 : 0}.${tune}.${steps}`;
  }

  /** Replace the music, keep the mode and the chosen track. */
  load(other) {
    this.tempo = other.tempo;
    this.echo = other.echo;
    this.tune = [...other.tune];
    this.steps = other.steps.map((track) => [...track]);
    this.#lastStep = null;
  }

  get current() {
    return TRACKS[this.track];
  }

  /** The note the wheel is on, for the current track. */
  get note() {
    return this.#wheelNote[this.track];
  }

  get isDrum() {
    return isDrum(this.current);
  }

  select(track) {
    this.track = track;
    this.mode = 'step';
    this.shift = false;
    this.#lastStep = null;
  }

  /**
   * Press a key: '1' to '16', 'play', 'write', 'track' or 'shift'. `now` is the step being played.
   * Returns the note to sound right away as { track, note }, or null.
   */
  press(key, now = 0) {
    const { shift } = this;
    if (key === 'shift') {
      this.shift = !shift;
      return null;
    }
    this.shift = false;
    if (key === 'play') {
      this.playing = !this.playing;
    } else if (key === 'write') {
      if (shift) {
        this.echo = !this.echo;
      } else {
        this.mode = this.mode === 'write' ? 'step' : 'write';
      }
    } else if (key === 'track') {
      if (shift) {
        this.steps[this.track].fill(null);
        this.#lastStep = null;
      } else {
        this.mode = this.mode === 'track' ? 'step' : 'track';
      }
    } else {
      return this.#pressStep(Number(key) - 1, now);
    }
    return null;
  }

  #pressStep(index, now) {
    if (this.mode === 'track') {
      if (index >= TRACKS.length) {
        return null;
      }
      this.select(index);
      return this.#sound();
    }
    if (this.mode === 'write') {
      if (!this.isDrum) {
        this.#wheelNote[this.track] = index;
      }
      if (this.playing) {
        this.set(this.track, now, this.isDrum ? 0 : index);
        return null; // the sequencer has just played this step or is about to
      }
      return this.#sound();
    }
    return this.toggle(this.track, index);
  }

  /** Turn a step on with the wheel's note, or off. Returns the note to sound, like press(). */
  toggle(track, step) {
    if (this.steps[track][step] !== null) {
      this.set(track, step, null);
      return null;
    }
    const note = isDrum(TRACKS[track]) ? 0 : this.#wheelNote[track];
    this.set(track, step, note);
    this.#lastStep = { track, step };
    return this.playing ? null : { track, note };
  }

  set(track, step, note) {
    this.steps[track][step] = note;
    this.muted.delete(track);
    this.#lastStep = null;
  }

  /** Turn the wheel by one click, up is 1 and down is -1. Returns the note to sound. */
  turn(direction) {
    const { track } = this;
    if (this.shift) {
      this.tempo = clamp(this.tempo + direction * TEMPO.step, TEMPO.min, TEMPO.max);
      return null;
    }
    if (this.isDrum) {
      this.tune[track] = clamp(this.tune[track] + direction, -TUNE_LIMIT, TUNE_LIMIT);
      return this.#sound();
    }
    const note = clamp(this.note + direction, 0, STEPS - 1);
    this.#wheelNote[track] = note;
    if (this.#lastStep?.track === track) {
      this.steps[track][this.#lastStep.step] = note; // retune the step placed last
    }
    return this.#sound();
  }

  #sound() {
    return { track: this.track, note: this.isDrum ? 0 : this.note };
  }

  /** Colours of the 20 key lights by key name, null for off. `position` is the step being played. */
  lights(position) {
    const { colour } = this.current;
    const lights = {
      play: this.playing ? '#38b764' : null,
      write: this.mode === 'write' ? '#ff3030' : null,
      track: this.mode === 'track' ? '#ffcd75' : null,
      shift: this.shift ? '#f4f4f4' : null,
    };
    for (let i = 0; i < STEPS; i++) {
      let light = null;
      if (this.mode === 'track') {
        light = i < TRACKS.length ? (i === this.track ? TRACKS[i].colour : dim(TRACKS[i].colour)) : null;
      } else if (this.mode === 'write') {
        light = !this.isDrum && i % SCALE.length === 0 ? colour : dim(colour); // octaves stand out
      } else if (this.steps[this.track][i] !== null) {
        light = colour;
      }
      if (this.playing && i === position && this.mode !== 'track') {
        light = light ? '#f4f4f4' : dim('#f4f4f4');
      }
      lights[i + 1] = light;
    }
    return lights;
  }
}

const dim = (colour) =>
  `#${colour.slice(1).match(/../g).map((part) => Math.round(parseInt(part, 16) * 0.42).toString(16).padStart(2, '0')).join('')}`;
