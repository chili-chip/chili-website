// Records a sample from the microphone. The sound stays in this browser tab.
import { MAX_SECONDS, trimSample } from './samples.js';

/**
 * Asks for the microphone and starts recording. Resolves once it runs, with:
 *   done: promise of the trimmed sound as mono floats at the context's rate, or null when it was too quiet
 *   stop(): end early; it ends by itself after MAX_SECONDS
 *   level(): how loud it is right now, 0 to 1
 */
export async function startRecording(ctx) {
  // The browser's call clean-up would swallow beatboxing and taps
  const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const stream = await navigator.mediaDevices.getUserMedia({ audio });
  const analyser = new AnalyserNode(ctx, { fftSize: 1024 });
  const input = ctx.createMediaStreamSource(stream);
  input.connect(analyser);
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  recorder.addEventListener('dataavailable', ({ data }) => chunks.push(data));
  const stopped = new Promise((resolve) => {
    recorder.addEventListener('stop', resolve, { once: true });
  });
  recorder.start();
  const stop = () => recorder.state === 'recording' && recorder.stop();
  const timer = setTimeout(stop, MAX_SECONDS * 1000);

  const finish = async () => {
    await stopped;
    clearTimeout(timer);
    input.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    const buffer = await ctx.decodeAudioData(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
    return trimSample(buffer.getChannelData(0), buffer.sampleRate);
  };
  const wave = new Float32Array(analyser.fftSize);
  return {
    done: finish(),
    stop,
    level() {
      analyser.getFloatTimeDomainData(wave);
      return Math.min(1, wave.reduce((most, value) => Math.max(most, Math.abs(value)), 0));
    },
  };
}
