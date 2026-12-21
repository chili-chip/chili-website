// Four sounds made in code, so there is something to play before you record your own.
import { SAMPLE_RATE as RATE } from './firmware/loop.js';

/** Sounds for the first sample slots, as mono floats. */
export const builtInSamples = () => [
  // Vowels as [formants in Hz] at the start and the end, pitch from and to
  voice({ seconds: 0.42, from: [530, 1840, 2480], to: [300, 2250, 2900], pitch: [150, 118], breath: 0.05 }), // hey
  voice({ seconds: 0.34, from: [570, 860, 2410], to: [400, 760, 2300], pitch: [165, 120], breath: 0.01 }), // oh
  voice({ seconds: 0.6, from: [300, 870, 2240], to: [730, 1090, 2440], pitch: [120, 190], breath: 0.01 }), // wah
  scratch(),
];

/** A buzzing pulse through three resonators that move from one vowel to another. */
function voice({ seconds, from, to, pitch, breath }) {
  const out = new Float32Array(Math.round(seconds * RATE));
  const memory = from.map(() => [0, 0]);
  const levels = [1, 0.6, 0.3];
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i / out.length;
    const time = i / RATE;
    phase = (phase + (pitch[0] + (pitch[1] - pitch[0]) * at + 3 * Math.sin(time * 34)) / RATE) % 1;
    const voiced = Math.min(1, Math.max(0, (time - breath) / 0.02));
    const input = (1 - 2 * phase) * voiced + (Math.random() * 2 - 1) * (time < breath ? 0.5 : 0.03);
    from.forEach((start, k) => {
      const frequency = start + (to[k] - start) * at;
      const radius = Math.exp((-Math.PI * (70 + k * 40)) / RATE);
      const turn = (2 * Math.PI * frequency) / RATE;
      const value = input * (1 - radius) + 2 * radius * Math.cos(turn) * memory[k][0] - radius ** 2 * memory[k][1];
      memory[k] = [value, memory[k][0]];
      out[i] += value * levels[k];
    });
    out[i] *= Math.min(1, (1 - at) * 5);
  }
  return evenOut(out);
}

/** A record pushed forward and pulled back. */
function scratch() {
  const out = new Float32Array(Math.round(0.26 * RATE));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i / out.length;
    phase += (200 + 1500 * Math.abs(Math.sin(at * Math.PI * 2))) / RATE;
    out[i] = (2 * (phase % 1) - 1 + (Math.random() - 0.5) * 0.9) * Math.abs(Math.sin(at * Math.PI * 2)) ** 0.6;
  }
  return evenOut(out);
}

/** Bring the loudest moment to just under full level. */
function evenOut(samples) {
  const peak = samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  return samples.map((value) => (value * 0.9) / peak);
}
