// The console's 2.0" screen: 320 x 240 pixels. Games draw at their own size and the console
// scales them up to the full height, centred, like the ST7789 driver in 32blit-sdk.

export const PANEL = { width: 320, height: 240 };

/** blit::PixelFormat */
export const FORMAT = { RGB: 0, RGBA: 1, P: 2, M: 3, RGB565: 4 };

/** Where a game of this size goes on the panel. */
export function fit(width, height) {
  const scale = Math.min(PANEL.width / width, PANEL.height / height);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  return { x: (PANEL.width - w) >> 1, y: (PANEL.height - h) >> 1, width: w, height: h };
}

/** Copy `count` pixels at `data` in the game's memory into RGBA. `palette` is the address of its RGBA pens. */
export function toRgba(heap, data, count, format, palette, out) {
  for (let i = 0, o = 0; i < count; i++, o += 4) {
    let r;
    let g;
    let b;
    if (format === FORMAT.RGB) {
      const at = data + i * 3;
      [r, g, b] = [heap[at], heap[at + 1], heap[at + 2]];
    } else if (format === FORMAT.RGBA) {
      const at = data + i * 4;
      [r, g, b] = [heap[at], heap[at + 1], heap[at + 2]];
    } else if (format === FORMAT.P) {
      const at = palette + heap[data + i] * 4;
      [r, g, b] = [heap[at], heap[at + 1], heap[at + 2]];
    } else if (format === FORMAT.RGB565) {
      const pixel = heap[data + i * 2] | (heap[data + i * 2 + 1] << 8);
      r = ((pixel >> 11) * 255) / 31;
      g = (((pixel >> 5) & 63) * 255) / 63;
      b = ((pixel & 31) * 255) / 31;
    } else {
      r = g = b = heap[data + i];
    }
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 255;
  }
}
