// Plays the demo tunes with the Web Audio API, so the page downloads no sound files.
import { eighth, score } from './tunes.js';

/** Notes are queued this far ahead, enough for the one second timers of a background tab. */
const LOOKAHEAD = 1.5;
const LEVELS = { lead: 0.2, arp: 0.055, bass: 0.3, hat: 0.03, snare: 0.12, kick: 0.5 };

export class Synth {
  #ctx;
  #master;
  #noise;
  #pulse;
  #take; // the tune being played: its own gain node, so a stop also silences queued notes

  /** Call from a click or key press: browsers block sound before one. */
  unlock() {
    if (!this.#ctx) {
      this.#ctx = new AudioContext();
      this.#master = this.#ctx.createGain();
      const soften = new BiquadFilterNode(this.#ctx, { type: 'lowpass', frequency: 5200 });
      this.#master.connect(soften).connect(new DynamicsCompressorNode(this.#ctx)).connect(this.#ctx.destination);
      this.#noise = this.#ctx.createBuffer(1, this.#ctx.sampleRate / 4, this.#ctx.sampleRate);
      const samples = this.#noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
      // 25% pulse wave, the classic handheld lead
      const imag = new Float32Array(24).map((_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) : 0));
      this.#pulse = this.#ctx.createPeriodicWave(imag, new Float32Array(24));
    }
    void this.#ctx.resume();
  }

  /** `level` from 0 to 1. */
  setVolume(level) {
    this.#master?.gain.setTargetAtTime(level * level, this.#ctx.currentTime, 0.02);
  }

  start(tune, position) {
    this.stop();
    if (!this.#ctx) {
      return;
    }
    const out = this.#ctx.createGain();
    out.connect(this.#master);
    const step = eighth(tune);
    const events = score(tune);
    this.#take = {
      out,
      step,
      events,
      next: events.findIndex((event) => event.at * step >= position - 0.01),
      zero: this.#ctx.currentTime + 0.05 - position,
    };
    this.queue();
  }

  stop() {
    this.#take?.out.disconnect();
    this.#take = null;
  }

  /** Queue the notes that are due soon. Call a few times a second while playing. */
  queue() {
    const take = this.#take;
    if (!take || take.next < 0) {
      return;
    }
    while (take.next < take.events.length) {
      const event = take.events[take.next];
      const at = take.zero + event.at * take.step;
      if (at > this.#ctx.currentTime + LOOKAHEAD) {
        break;
      }
      this.#note(event, Math.max(at, this.#ctx.currentTime), event.length * take.step, take.out);
      take.next++;
    }
  }

  #note({ voice, note }, at, length, out) {
    const gain = this.#ctx.createGain();
    const level = LEVELS[voice];
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.008);
    let source;
    let end = at + length;
    if (note === undefined && voice !== 'kick') {
      source = new AudioBufferSourceNode(this.#ctx, { buffer: this.#noise });
      const filter = new BiquadFilterNode(this.#ctx, { type: 'highpass', frequency: voice === 'hat' ? 4500 : 1400 });
      end = at + (voice === 'hat' ? 0.05 : 0.14);
      source.connect(filter).connect(gain);
    } else {
      source = this.#ctx.createOscillator();
      if (voice === 'kick') {
        source.frequency.setValueAtTime(130, at);
        source.frequency.exponentialRampToValueAtTime(42, at + 0.12);
        end = at + 0.18;
      } else {
        source.frequency.value = 440 * 2 ** ((note - 69) / 12);
        if (voice === 'bass') {
          source.type = 'triangle';
        } else {
          source.setPeriodicWave(this.#pulse);
        }
        gain.gain.setTargetAtTime(level * 0.55, at + 0.02, 0.12);
      }
      source.connect(gain);
    }
    gain.gain.setTargetAtTime(0, Math.max(at + 0.01, end - 0.05), 0.02);
    gain.connect(out);
    source.start(at);
    source.stop(end + 0.1);
  }
}
