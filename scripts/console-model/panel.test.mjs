import { test } from 'node:test';
import assert from 'node:assert/strict';
import { panelFor, panelBoxes, ER_TFT020_3 } from './panel.mjs';

test('panelFor: the display module board needs the 2.0" panel added', () => {
  const footprints = [
    { ref: 'U4', value: 'DISPLAY_MODULE', footprint: 'vgc-zero-footprints:ChiliDisplayModule_Host' },
  ];
  assert.equal(panelFor(footprints), ER_TFT020_3);
});

test('panelFor: the Waveshare OLED brings its own screen', () => {
  const footprints = [
    { ref: 'U4', value: 'DISPLAY_MODULE', footprint: 'vgc-zero-footprints:SSD1351_OLED_128x128_WAVESHARE' },
  ];
  assert.equal(panelFor(footprints), null);
});

test('panelBoxes places the panel from the board corner, in metres', () => {
  // Board top-left corner at x 70.7 mm, z 57.5 mm; front copper at y 1.5 mm; module top 5.2 mm.
  const { bezel, screen } = panelBoxes({ x: 0.0707, z: 0.0575 }, 0.0052, ER_TFT020_3);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
  near(bezel.min[0], 0.0707 + 0.0011);
  near(bezel.max[0], 0.0707 + 0.0489);
  near(bezel.min[2], 0.0575 + 0.0040);
  near(bezel.max[2], 0.0575 + 0.0386);
  near(bezel.min[1], 0.0052);
  near(bezel.max[1], 0.0052 + ER_TFT020_3.thickness / 1000);
  // Active area sits on top, centred, 4:3
  near(screen.min[1], bezel.max[1]);
  near((screen.min[0] + screen.max[0]) / 2, (bezel.min[0] + bezel.max[0]) / 2);
  near((screen.max[0] - screen.min[0]) / (screen.max[2] - screen.min[2]), 4 / 3);
});
