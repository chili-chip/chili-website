// Turns a tune into sound with the Web Audio API.
import { duration, eighth, score } from './tunes.js';

const LEVELS = { lead: 0.2, arp: 0.055, bass: 0.3, hat: 0.03, snare: 0.12, kick: 0.5 };
const RATE = 48000;

/** The whole tune as [left, right]. */
export async function render(tune) {
  const ctx = new OfflineAudioContext(2, Math.ceil(duration(tune) * RATE), RATE);
  const master = new GainNode(ctx, { gain: 0.8 });
  master.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7000 })).connect(new DynamicsCompressorNode(ctx)).connect(ctx.destination);
  const noise = ctx.createBuffer(1, RATE / 4, RATE);
  noise.copyToChannel(new Float32Array(RATE / 4).map(() => Math.random() * 2 - 1), 0);
  // 25% pulse wave, the classic handheld lead
  const imag = new Float32Array(24).map((_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) : 0));
  const pulse = ctx.createPeriodicWave(imag, new Float32Array(24));
  const step = eighth(tune);

  for (const { voice, note, at: eighths, length } of score(tune)) {
    const at = eighths * step;
    let end = at + length * step;
    const level = LEVELS[voice];
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.008);
    let source;
    if (note === undefined && voice !== 'kick') {
      source = new AudioBufferSourceNode(ctx, { buffer: noise });
      const filter = new BiquadFilterNode(ctx, { type: 'highpass', frequency: voice === 'hat' ? 4500 : 1400 });
      end = at + (voice === 'hat' ? 0.05 : 0.14);
      source.connect(filter).connect(gain);
    } else {
      source = ctx.createOscillator();
      if (voice === 'kick') {
        source.frequency.setValueAtTime(130, at);
        source.frequency.exponentialRampToValueAtTime(42, at + 0.12);
        end = at + 0.18;
      } else {
        source.frequency.value = 440 * 2 ** ((note - 69) / 12);
        if (voice === 'bass') {
          source.type = 'triangle';
        } else {
          source.setPeriodicWave(pulse);
        }
        gain.gain.setTargetAtTime(level * 0.55, at + 0.02, 0.12);
      }
      source.connect(gain);
    }
    gain.gain.setTargetAtTime(0, Math.max(at + 0.01, end - 0.05), 0.02);
    const side = voice === 'arp' ? (eighths % 2 ? 0.5 : -0.5) : 0;
    gain.connect(new StereoPannerNode(ctx, { pan: side })).connect(master);
    source.start(at);
    source.stop(end + 0.1);
  }
  const sound = await ctx.startRendering();
  return [sound.getChannelData(0), sound.getChannelData(1)];
}
