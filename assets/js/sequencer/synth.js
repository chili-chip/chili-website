// Plays a Loop with the Web Audio API. The sounds are made in code, the samples come from samples.js or the microphone.
import { STEPS, TRACKS, semitones } from './loop.js';
import { builtInSamples } from './samples.js';

const LOOKAHEAD = 0.12;
const SWING = 0.08;
/** The sample note that plays at the pitch it was recorded, one octave above the lowest. */
const SAMPLE_ROOT = 12;
const LEVELS = { kick: 1, snare: 0.5, hat: 0.2, clap: 0.45, bass: 0.32, lead: 0.1, pads: 0.5, keys: 0.42 };

const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class Synth {
  /** Sound for each sample slot, as an AudioBuffer. Set once unlocked. */
  samples = [];
  #ctx;
  #out;
  #filter;
  #echo;
  #delay;
  #noise;
  #take = null; // the running loop: its own gain node, so a stop also silences queued notes
  #tilt = 0;

  /** Call from a click or key press: browsers block sound before one. */
  unlock() {
    if (!this.#ctx) {
      this.#build();
    }
    void this.#ctx.resume();
    return this.#ctx;
  }

  #build() {
    const ctx = new AudioContext();
    this.#ctx = ctx;
    this.#out = new GainNode(ctx, { gain: 0.8 });
    this.#filter = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 5 });
    this.#echo = new GainNode(ctx, { gain: 0 });
    this.#delay = new DelayNode(ctx, { maxDelayTime: 1 });
    const feedback = new GainNode(ctx, { gain: 0.35 });
    const limiter = new DynamicsCompressorNode(ctx);
    this.#out.connect(this.#filter).connect(limiter).connect(ctx.destination);
    this.#filter.connect(this.#echo).connect(this.#delay).connect(limiter);
    this.#delay.connect(feedback).connect(this.#delay);
    this.#noise = this.#buffer(Float32Array.from({ length: ctx.sampleRate }, () => Math.random() * 2 - 1));
    this.samples = builtInSamples(ctx.sampleRate).map((data) => this.#buffer(data));
    this.tilt(this.#tilt);
  }

  #buffer(data) {
    const buffer = new AudioBuffer({ length: data.length, sampleRate: this.#ctx.sampleRate });
    buffer.copyToChannel(data, 0);
    return buffer;
  }

  setSample(slot, data) {
    this.samples[slot] = this.#buffer(data);
  }

  /** 0 is flat, 1 is tipped all the way: the filter closes. */
  tilt(amount) {
    this.#tilt = amount;
    this.#filter?.frequency.setTargetAtTime(18000 * (220 / 18000) ** amount, this.#ctx.currentTime, 0.02);
  }

  start(loop) {
    this.stop();
    const out = new GainNode(this.#ctx);
    out.connect(this.#out);
    this.#take = { loop, out, step: 0, at: this.#ctx.currentTime + 0.05, played: [] };
    this.queue();
  }

  stop() {
    this.#take?.out.disconnect();
    this.#take = null;
  }

  /** Queue the steps that are due. Call at least every 50 ms while playing. */
  queue() {
    const take = this.#take;
    if (!take) {
      return;
    }
    const { loop, played } = take;
    const length = 60 / loop.tempo / 4;
    const now = this.#ctx.currentTime;
    this.#echo.gain.setTargetAtTime(loop.echo ? 0.28 : 0, now, 0.02);
    this.#delay.delayTime.setTargetAtTime(length * 3, now, 0.02);
    if (take.at < now) {
      take.at = now; // the browser held the timer back: go on from here instead of catching up
    }
    while (take.at < now + LOOKAHEAD) {
      const { step } = take;
      const at = take.at + (step % 2 ? length * SWING : 0);
      TRACKS.forEach((_, track) => {
        const note = loop.steps[track][step];
        if (note !== null && !loop.muted.has(track)) {
          this.#sound(loop, { track, note, step }, at, take.out);
        }
      });
      played.push({ step, at });
      take.step = (step + 1) % STEPS;
      take.at += length;
    }
    // Keep the step that sounds now and the ones to come
    while (played.length > 1 && played[1].at <= this.#heard) {
      played.shift();
    }
  }

  /** The moment that is coming out of the speaker, behind the clock by the output delay. */
  get #heard() {
    return this.#ctx.currentTime - (this.#ctx.outputLatency || 0);
  }

  /** The step that sounds now, or -1. */
  get position() {
    return this.#take?.played.findLast(({ at }) => at <= this.#heard)?.step ?? -1;
  }

  /** The step that a key press right now belongs to: the nearest one. */
  nearestStep(tempo) {
    const half = 60 / tempo / 8;
    return this.#take?.played.findLast(({ at }) => at <= this.#heard + half)?.step ?? 0;
  }

  /** Sound one note now. */
  play(loop, { track, note }) {
    this.#sound(loop, { track, note, step: 0 }, this.#ctx.currentTime + 0.005, this.#out);
  }


  #sound(loop, { track, note, step }, at, out) {
    const { id, base } = TRACKS[track];
    const tune = 2 ** (loop.tune[track] / 12);
    const level = LEVELS[id];
    if (id === 'kick') {
      const tone = this.#tone('sine', 160 * tune, at, 0.4);
      tone.frequency.exponentialRampToValueAtTime(42 * tune, at + 0.12);
      tone.connect(this.#envelope(at, level, 0.38, out));
    } else if (id === 'snare') {
      this.#hiss('bandpass', 1900 * tune, 0.8, at, 0.2).connect(this.#envelope(at, level, 0.17, out));
      this.#tone('triangle', 190 * tune, at, 0.1).connect(this.#envelope(at, level * 0.6, 0.08, out));
    } else if (id === 'hat') {
      const accent = step % 4 === 2 ? 1.5 : 1;
      this.#hiss('highpass', 7000 * tune, 0.7, at, 0.08).connect(this.#envelope(at, level * accent, 0.05, out));
    } else if (id === 'clap') {
      for (const [delay, length] of [[0, 0.012], [0.011, 0.012], [0.022, 0.012], [0.033, 0.19]]) {
        this.#hiss('bandpass', 1200 * tune, 1.2, at + delay, length).connect(this.#envelope(at + delay, level, length, out));
      }
    } else if (id === 'bass') {
      const filter = new BiquadFilterNode(this.#ctx, { type: 'lowpass', Q: 9 });
      filter.frequency.setValueAtTime(2200, at);
      filter.frequency.exponentialRampToValueAtTime(180, at + 0.22);
      this.#tone('sawtooth', hertz(base + semitones(note)), at, 0.35).connect(filter).connect(this.#envelope(at, level, 0.3, out));
    } else if (id === 'lead') {
      const frequency = hertz(base + semitones(note));
      const tone = this.#tone('square', frequency, at, 0.45);
      const bell = new GainNode(this.#ctx);
      bell.gain.setValueAtTime(frequency * 1.5, at);
      bell.gain.exponentialRampToValueAtTime(1, at + 0.25);
      this.#tone('sine', frequency * 2, at, 0.45).connect(bell).connect(tone.frequency);
      tone.connect(this.#envelope(at, level, 0.4, out));
    } else {
      this.#sample(id === 'pads' ? note : 0, id === 'pads' ? 0 : semitones(note) - SAMPLE_ROOT, at, level, out);
    }
  }

  #sample(slot, pitch, at, level, out) {
    const buffer = this.samples[slot];
    if (buffer) {
      const source = new AudioBufferSourceNode(this.#ctx, { buffer, playbackRate: 2 ** (pitch / 12) });
      source.connect(new GainNode(this.#ctx, { gain: level })).connect(out);
      source.start(at);
    }
  }

  #tone(type, frequency, at, length) {
    const source = new OscillatorNode(this.#ctx, { type });
    source.frequency.setValueAtTime(frequency, at);
    source.start(at);
    source.stop(at + length);
    return source;
  }

  #hiss(type, frequency, Q, at, length) {
    const source = new AudioBufferSourceNode(this.#ctx, { buffer: this.#noise });
    source.start(at, Math.random() * 0.7);
    source.stop(at + length);
    return source.connect(new BiquadFilterNode(this.#ctx, { type, frequency, Q }));
  }

  #envelope(at, level, length, out) {
    const gain = new GainNode(this.#ctx, { gain: 0 });
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(out);
    return gain;
  }
}
