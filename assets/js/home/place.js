// Where a device is, from the places the page keeps for it (.hm-slot). No DOM here, so it can be tested.

/** Places closer than this, in screen heights, are joined by a flight. Between others the device is out of view. */
const FLIGHT = 1.4;
/** A device has arrived when its next place is this far below the middle, in screen heights. */
const SETTLED = 0.3;

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/**
 * `slots` are a device's places from top to bottom: { x, y, height, pose }, the centre and height in pixels in the
 * view, and pose { x, y, z } in radians. Returns the same for the device now, with `arriving` from 1 to 0 while it
 * comes into view from below.
 */
export function placeAt(slots, viewHeight) {
  const middle = viewHeight / 2;
  const next = slots.findIndex(({ y }) => y > middle);
  if (next === 0) {
    return { ...slots[0], arriving: 0 };
  }
  if (next < 0) {
    return { ...slots.at(-1), arriving: 0 };
  }
  const [from, to] = [slots[next - 1], slots[next]];
  const gap = to.y - from.y;
  if (gap > viewHeight * FLIGHT) {
    const near = middle - from.y < to.y - middle ? from : to;
    return { ...near, arriving: near === to ? Math.min(1, Math.max(0, (to.y - middle) / viewHeight - SETTLED)) : 0 };
  }
  const t = smooth(Math.min(1, (middle - from.y) / (gap - viewHeight * SETTLED)));
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    height: mix(from.height, to.height, t),
    pose: { x: mix(from.pose.x, to.pose.x, t), y: mix(from.pose.y, to.pose.y, t), z: mix(from.pose.z, to.pose.z, t) },
    arriving: 0,
  };
}
