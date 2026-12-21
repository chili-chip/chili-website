// Streams the microphone to the toy. The sound stays in this browser tab.
import { SAMPLE_RATE } from './firmware/loop.js';

const WORKLET = `
registerProcessor('microphone', class extends AudioWorkletProcessor {
  process([[input]]) {
    if (input) this.port.postMessage(input);
    return true;
  }
});`;

/**
 * Asks for the microphone, then calls onSamples with mono floats at the toy's rate until stop() is called.
 * It has its own AudioContext at the microphone's rate, because Firefox does not mix rates in one context.
 */
export async function openMicrophone(onSamples) {
  // The browser's call clean-up would swallow beatboxing and taps
  const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const stream = await navigator.mediaDevices.getUserMedia({ audio });
  const context = new AudioContext();
  const stop = () => {
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  };
  try {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(context, 'microphone', { numberOfOutputs: 0 });
    const resample = createResampler(context.sampleRate / SAMPLE_RATE);
    node.port.onmessage = ({ data }) => onSamples(resample(data));
    context.createMediaStreamSource(stream).connect(node);
    await context.resume();
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}

/** Changes the rate of a stream of blocks. `ratio` is the rate in divided by the rate out. */
export function createResampler(ratio) {
  let last = 0; // the input before this block
  let at = 0; // position of the next output, in inputs from `last`
  return (block) => {
    const input = Float32Array.of(last, ...block);
    const out = [];
    for (; at < block.length; at += ratio) {
      const index = Math.floor(at);
      out.push(input[index] + (input[index + 1] - input[index]) * (at - index));
    }
    at -= block.length;
    last = block.at(-1);
    return Float32Array.from(out);
  };
}
