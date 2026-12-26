// The phone's own motion sensor, in place of the toy's.

export const hasMotion = 'DeviceOrientationEvent' in window && window.matchMedia('(pointer: coarse)').matches;

/** Asks for permission where that is needed, then calls onTilt(forward, side) in g. Rejects when it is refused. */
export async function openMotion(onTilt) {
  if ((await DeviceOrientationEvent.requestPermission?.()) === 'denied') {
    throw new Error('The motion sensor is not allowed');
  }
  const radians = Math.PI / 180;
  window.addEventListener('deviceorientation', ({ beta, gamma }) => {
    if (beta !== null) {
      onTilt(-Math.sin(beta * radians), Math.sin(gamma * radians) * Math.cos(beta * radians));
    }
  });
}
