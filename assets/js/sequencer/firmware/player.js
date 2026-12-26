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
  process(_, outputs) {
    const [left, right] = outputs[0];
    for (let i = 0; i < left.length; i++) {
      const block = this.blocks[0];
      if (!block) break;
      left[i] = block[this.at]; if (right) right[i] = block[this.at + 1];
      this.at += 2; this.played++;
      if (this.at >= block.length) { this.blocks.shift(); this.at = 0; }
    }
    this.port.postMessage({ played: this.played });
    return true;
  }
}
registerProcessor('loop-queue', Queue);`;

// Linear resampling to the rate of the loop. The filter in front removes what would alias.
const MICROPHONE = `
class Microphone extends AudioWorkletProcessor {
  constructor() { super(); this.at = 0; this.last = 0; }
  process([[input]]) {
    if (!input) return true;
    const step = sampleRate / ${SAMPLE_RATE};
    const out = [];
    for (; this.at < input.length; this.at += step) {
      const i = Math.floor(this.at);
      const before = i ? input[i - 1] : this.last;
      out.push(before + (input[i] - before) * (this.at - i));
    }
    this.at -= input.length;
    this.last = input[input.length - 1];
    this.port.postMessage(Float32Array.from(out));
    return true;
  }
}
registerProcessor('loop-microphone', Microphone);`;

async function addWorklet(context, code) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  await context.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
}

// iPhones treat page sound like a ringtone, which the silent switch mutes, unless the page says it plays music.
// "playback" does not allow the microphone.
function setAudioSession(type) {
  if (navigator.audioSession) navigator.audioSession.type = type;
}

export class Player {
  /** Browsers only start sound from a click or key press. Call resume() from every one of those. */
  constructor(loop) {
    this.loop = loop;
    setAudioSession('playback');
    this.context = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
    this.ready = this.#connect();
    this.resume();
  }

  /**
   * Starts the sound, also after a phone call or another app stopped it. Safari only listens directly inside the
   * event handler, so do not `await` anything before it. A touch counts when the finger goes up, not down.
   */
  resume() {
    // Not awaited: without a click, Safari never answers
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  async #connect() {
    await addWorklet(this.context, WORKLET);
    this.node = new AudioWorkletNode(this.context, 'loop-queue', { outputChannelCount: [2] });
    this.node.connect(this.context.destination);
    this.sent = 0; // frames
    this.node.port.onmessage = ({ data }) => {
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
    setAudioSession('play-and-record');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch (error) {
      setAudioSession('playback');
      throw error;
    }
    // A context of its own, at the rate of the microphone: Firefox refuses to mix rates.
    const context = new AudioContext();
    await addWorklet(context, MICROPHONE);
    const source = context.createMediaStreamSource(stream);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 13000;
    const node = new AudioWorkletNode(context, 'loop-microphone', { numberOfOutputs: 0 });
    node.port.onmessage = ({ data }) => { if (this.loop.recording) this.loop.microphone(data); };
    source.connect(filter).connect(node);
    this.microphone = { context, stream };
  }

  /** Lets go of the microphone, until useMicrophone() is called again. */
  async closeMicrophone() {
    const { microphone } = this;
    this.microphone = null;
    microphone?.stream.getTracks().forEach((t) => t.stop());
    await microphone?.context.close();
    if (microphone) setAudioSession('playback');
  }

  async stop() {
    await this.closeMicrophone();
    await this.context.close();
  }
}
