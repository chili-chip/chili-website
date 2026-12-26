// Plays a ChiliJam through Web Audio.
//
// The player runs on the page itself and hands short blocks to an audio worklet. That needs no SharedArrayBuffer,
// so it works on any host. If the page is busy for longer than the buffer, the sound has a gap.

const BLOCK = 256;
const BUFFERED = 0.12; // seconds kept ahead of the speaker

// The player changes its rate to fit the song, a browser cannot. So the worklet converts, with a cubic curve
// through four samples. At the same rate this changes nothing.
const WORKLET = `
class JamSpeaker extends AudioWorkletProcessor {
  constructor() {
    super();
    this.blocks = []; this.at = 0; this.played = 0; this.told = 0;
    this.between = 0; this.recent = Array.from({ length: 4 }, () => [0, 0]);
    this.port.onmessage = ({ data }) => this.blocks.push(data);
  }
  next() {
    const block = this.blocks[0];
    const frame = this.recent.shift();
    frame[0] = block ? block.samples[this.at] : 0;
    frame[1] = block ? block.samples[this.at + 1] : 0;
    this.recent.push(frame);
    if (!block) return;
    this.played += 1 / block.rate;
    this.at += 2;
    if (this.at >= block.samples.length) { this.blocks.shift(); this.at = 0; }
  }
  process(_, [out]) {
    for (let i = 0; i < out[0].length; i++) {
      const t = this.between;
      for (let c = 0; c < out.length; c++) {
        const [a, b, d, e] = [this.recent[0][c], this.recent[1][c], this.recent[2][c], this.recent[3][c]];
        out[c][i] = b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
      }
      this.between += (this.blocks[0]?.rate ?? sampleRate) / sampleRate;
      for (; this.between >= 1; this.between--) this.next();
    }
    if (currentTime - this.told > 0.01) {
      this.told = currentTime;
      this.port.postMessage(this.played);
    }
    return true;
  }
}
registerProcessor('jam-speaker', JamSpeaker);`;

export class Speaker {
  /** Create it when the visitor uses the player, not before: on an iPhone it stops the music of other apps. */
  constructor(jam) {
    this.jam = jam;
    // The silent switch of an iPhone mutes a page, unless the page says it plays music
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    this.context = new AudioContext({ latencyHint: 'interactive' });
    this.ready = this.#connect();
    this.resume();
  }

  /**
   * Starts the sound, also after a phone call stopped it. Call it from every click, key press and end of a touch.
   * Safari only listens directly inside the event handler, so do not `await` anything before it.
   */
  resume() {
    // Not awaited: outside a click, Safari never answers
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }

  async #connect() {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await this.context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    this.node = new AudioWorkletNode(this.context, 'jam-speaker', { numberOfInputs: 0, outputChannelCount: [2] });
    this.node.connect(this.context.destination);
    this.sent = 0; // seconds
    this.node.port.onmessage = ({ data }) => this.#fill(data);
    this.#fill(0);
  }

  // The sound keeps the player going, also in a background tab, where the page gets no frames.
  #fill(played) {
    this.jam.tick();
    while (this.sent - played < BUFFERED) {
      const block = this.jam.render(BLOCK);
      this.sent += BLOCK / block.rate;
      this.node.port.postMessage(block, [block.samples.buffer]);
      this.jam.tick();
    }
  }
}
