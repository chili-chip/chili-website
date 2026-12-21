// Plays a ChiliLoop through Web Audio, and records the browser microphone into it.
//
// The loop runs on the page itself and hands short blocks to an audio worklet. That needs no
// SharedArrayBuffer, so it works on any host. If the page is busy for longer than the buffer,
// the sound has a gap.

import { SAMPLE_RATE } from './loop.js';

const BLOCK = 256;
const BUFFERED = 0.06; // seconds kept ahead of the speaker

const WORKLET = `
class Queue extends AudioWorkletProcessor {
  constructor() {
    super();
    this.blocks = []; this.at = 0; this.played = 0;
    this.port.onmessage = (e) => this.blocks.push(e.data);
  }
  process(inputs, outputs) {
    const [left, right] = outputs[0];
    for (let i = 0; i < left.length; i++) {
      const block = this.blocks[0];
      if (!block) break;
      left[i] = block[this.at]; if (right) right[i] = block[this.at + 1];
      this.at += 2; this.played++;
      if (this.at >= block.length) { this.blocks.shift(); this.at = 0; }
    }
    this.port.postMessage({ played: this.played, input: inputs[0][0] });
    return true;
  }
}
registerProcessor('loop-queue', Queue);`;

export class Player {
  /** Call from a click or key press: browsers only start sound then. */
  static async start(loop) {
    const context = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    await context.resume();
    return new Player(loop, context);
  }

  constructor(loop, context) {
    this.loop = loop;
    this.context = context;
    this.node = new AudioWorkletNode(context, 'loop-queue', { outputChannelCount: [2] });
    this.node.connect(context.destination);
    this.sent = 0; // frames
    this.node.port.onmessage = ({ data }) => {
      if (data.input && loop.recording) loop.microphone(data.input);
      this.#fill(data.played);
    };
    this.#fill(0);
  }

  #fill(played) {
    for (; this.sent - played < BUFFERED * SAMPLE_RATE; this.sent += BLOCK) {
      const block = this.loop.render(BLOCK);
      this.node.port.postMessage(block, [block.buffer]);
    }
  }

  /** Asks for the microphone. Recording in the loop then works as on the device. */
  async useMicrophone() {
    if (this.microphone) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.microphone = this.context.createMediaStreamSource(stream);
    this.microphone.connect(this.node);
  }

  async stop() {
    this.microphone?.mediaStream.getTracks().forEach((t) => t.stop());
    await this.context.close();
  }
}
