// The music player's firmware with its demo songs. The landing page loads this file when someone uses the player.
import { createDemo } from '../music-player/demo.js';
import { SCREEN_SIZE } from '../music-player/firmware/jam.js';
import { Speaker } from '../music-player/firmware/speaker.js';

/** `onKey` hears every key, `onScreen` runs after the 128 x 128 canvas `screen` changed. */
export async function createPlayer({ firmware, music, screen, onKey, onScreen }) {
  const { jam, key, press } = await createDemo({
    module: { locateFile: () => firmware },
    load: async (path) => {
      const response = await fetch(music + path);
      if (!response.ok) {
        throw new Error(`${path}: ${response.status}`);
      }
      return new Uint8Array(await response.arrayBuffer());
    },
    onKey,
  });
  const context = screen.getContext('2d');
  const image = context.createImageData(SCREEN_SIZE, SCREEN_SIZE);
  const frame = () => {
    requestAnimationFrame(frame);
    jam.tick();
    if (jam.paint(image)) {
      context.putImageData(image, 0, 0);
      onScreen();
    }
  };
  frame();
  const speaker = new Speaker(jam);
  speaker.ready.catch((error) => console.warn('No sound:', error));
  return {
    key,
    press,
    resume: () => speaker.resume(),
    get playing() {
      return jam.playing;
    },
  };
}
