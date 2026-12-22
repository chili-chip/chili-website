// Chili Loop in JavaScript. A thin, typed layer over the WebAssembly build.
//
//   const loop = await ChiliLoop.create();
//   loop.press(KEY.PLAY);
//   const samples = loop.render(512);   // interleaved stereo, 32 kHz, -1 to 1

import createChiliLoop from './chili-loop.js';

export const SAMPLE_RATE = 32000;
export const SCREEN = { width: 72, height: 40 };
export const KEY = { PLAY: 16, WRITE: 17, TRACK: 18, SHIFT: 19 };
export const TRACKS = ['Kick', 'Snare', 'Hat', 'Clap', 'Bass', 'Lead', 'Sample A', 'Sample B'];
const MAX_FRAMES = 4096;

export class ChiliLoop {
  static async create(options) {
    return new ChiliLoop(await createChiliLoop(options));
  }

  constructor(module) {
    this.m = module;
  }

  // ---- input. Keys 0 to 15 are the steps, then KEY.
  key(index, down) { this.m._loop_key(index, down ? 1 : 0); }
  press(index) { this.key(index, true); this.key(index, false); }
  wheel(clicks) { this.m._loop_wheel(clicks); }
  wheelPush(down) { this.m._loop_wheel_push(down ? 1 : 0); }
  /** In g. Works while SHIFT is held: forward closes the filter, side bends the pitch. */
  tilt(forward, side = 0) { this.m._loop_tilt(forward, side); }
  /** Call every frame with a clock in milliseconds, such as performance.now(). */
  tick(now) { this.m._loop_tick(now); }

  // ---- output
  /** Renders up to 4096 frames of interleaved stereo as a new Float32Array. */
  render(frames) {
    const at = this.m._loop_render(Math.min(frames, MAX_FRAMES)) >> 1;
    const gain = this.volume;
    return Float32Array.from(this.m.HEAP16.subarray(at, at + Math.min(frames, MAX_FRAMES) * 2), (v) => (v / 32768) * gain);
  }
  /** 72 x 40 bytes, 1 = lit, row by row. */
  screen() {
    const at = this.m._loop_screen();
    const out = new Uint8Array(SCREEN.width * SCREEN.height);
    for (let i = 0; i < out.length; i++) {
      const x = i % SCREEN.width;
      const y = (i / SCREEN.width) | 0;
      out[i] = (this.m.HEAPU8[at + (y >> 3) * SCREEN.width + x] >> (y & 7)) & 1;
    }
    return out;
  }
  /** 20 colours as [r, g, b], in key order. */
  lights() {
    const at = this.m._loop_lights();
    return Array.from({ length: 20 }, (_, i) => Array.from(this.m.HEAPU8.subarray(at + i * 3, at + i * 3 + 3)));
  }
  get playing() { return this.m._loop_playing() === 1; }
  get step() { return this.m._loop_step(); }
  get track() { return this.m._loop_track(); }
  /** Picks a track (0 to 7) without playing its sound. */
  set track(index) { this.m._loop_set_track(index); }
  /** Beats per minute, 60 to 200. */
  get tempo() { return this.m._loop_tempo(); }
  set tempo(bpm) { this.m._loop_set_tempo(bpm); }
  get recording() { return this.m._loop_recording() === 1; }
  get volume() { return (this.m._loop_volume() / 16) ** 2; }

  // ---- loops
  /** The whole project as the bytes of a .loop file. */
  save() {
    this.m._loop_save();
    const at = this.m._loop_file();
    return this.m.HEAPU8.slice(at, at + this.m._loop_file_size());
  }
  /** Returns false, and changes nothing, if the bytes are not a valid .loop file. */
  load(bytes) {
    if (bytes.length !== this.m._loop_file_size()) return false;
    this.m.HEAPU8.set(bytes, this.m._loop_file());
    return this.m._loop_load() === 1;
  }
  /** The current pattern: 8 tracks of 16 notes, null = off. */
  getPattern() {
    return TRACKS.map((_, t) => Array.from({ length: 16 }, (__, s) => {
      const note = this.m._loop_get_step(t, s);
      return note < 0 ? null : note;
    }));
  }
  setPattern(tracks) {
    tracks.forEach((steps, t) => steps.forEach((note, s) => this.m._loop_set_step(t, s, note ?? -1)));
  }

  // ---- samples, as 32 kHz mono floats
  /** Feeds the microphone. Only needed while `recording` is true. */
  microphone(samples) {
    this.#eachChunk(samples, (frames) => this.m._loop_microphone(frames));
  }
  /** Puts a finished sound into a slot (0 to 15). Longer than 4 s is cut off. */
  loadSample(slot, samples) {
    if (this.m._loop_sample_begin() !== 1) return false;
    this.microphone(samples);
    return this.m._loop_sample_end(slot) === 1;
  }
  #eachChunk(samples, send) {
    for (let at = 0; at < samples.length; at += MAX_FRAMES) {
      const chunk = samples.subarray(at, at + MAX_FRAMES);
      const to = this.m._loop_audio() >> 1;
      chunk.forEach((v, i) => { this.m.HEAP16[to + i] = Math.max(-1, Math.min(1, v)) * 32767; });
      send(chunk.length);
    }
  }
}
