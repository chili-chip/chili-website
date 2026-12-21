// The sample slots: four sounds made in code, so there is something to play before you record your own.

/** Longest recording in seconds, as planned for the toy. */
export const MAX_SECONDS = 4;

/** Cut the silence off both ends and bring the level up. Returns null when nothing was loud enough. */
export function trimSample(data, rate) {
  const peak = data.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  if (peak < 0.01) {
    return null;
  }
  const isLoud = (value) => Math.abs(value) > peak * 0.08;
  const start = Math.max(0, data.findIndex(isLoud) - Math.round(rate * 0.004));
  const end = Math.min(data.length, data.findLastIndex(isLoud) + Math.round(rate * 0.05));
  const fade = Math.min(rate * 0.01, end - start);
  return data.slice(start, end).map((value, i, { length }) => (value * 0.9 * Math.min(1, (length - i) / fade)) / peak);
}

export const builtInSamples = (rate) => [
  // Vowels as [formants in Hz] at the start and the end, pitch from and to
  voice(rate, { seconds: 0.42, from: [530, 1840, 2480], to: [300, 2250, 2900], pitch: [150, 118], breath: 0.05 }), // hey
  voice(rate, { seconds: 0.34, from: [570, 860, 2410], to: [400, 760, 2300], pitch: [165, 120], breath: 0.01 }), // oh
  voice(rate, { seconds: 0.6, from: [300, 870, 2240], to: [730, 1090, 2440], pitch: [120, 190], breath: 0.01 }), // wah
  scratch(rate),
];

/** A buzzing pulse through three resonators that move from one vowel to another. */
function voice(rate, { seconds, from, to, pitch, breath }) {
  const out = new Float32Array(Math.round(seconds * rate));
  const memory = from.map(() => [0, 0]);
  const levels = [1, 0.6, 0.3];
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i / out.length;
    const time = i / rate;
    phase = (phase + (pitch[0] + (pitch[1] - pitch[0]) * at + 3 * Math.sin(time * 34)) / rate) % 1;
    const voiced = Math.min(1, Math.max(0, (time - breath) / 0.02));
    const input = (1 - 2 * phase) * voiced + (Math.random() * 2 - 1) * (time < breath ? 0.5 : 0.03);
    from.forEach((start, k) => {
      const frequency = start + (to[k] - start) * at;
      const radius = Math.exp((-Math.PI * (70 + k * 40)) / rate);
      const turn = (2 * Math.PI * frequency) / rate;
      const value = input * (1 - radius) + 2 * radius * Math.cos(turn) * memory[k][0] - radius ** 2 * memory[k][1];
      memory[k] = [value, memory[k][0]];
      out[i] += value * levels[k];
    });
    out[i] *= Math.min(1, (1 - at) * 5);
  }
  return trimSample(out, rate);
}

/** A record pushed forward and pulled back. */
function scratch(rate) {
  const out = new Float32Array(Math.round(0.26 * rate));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i / out.length;
    phase += (200 + 1500 * Math.abs(Math.sin(at * Math.PI * 2))) / rate;
    out[i] = (2 * (phase % 1) - 1 + (Math.random() - 0.5) * 0.9) * Math.abs(Math.sin(at * Math.PI * 2)) ** 0.6;
  }
  return trimSample(out, rate);
}
