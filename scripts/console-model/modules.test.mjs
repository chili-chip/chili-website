import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFootprints, moduleName, nodeNames, REQUIRED_MODULES } from './modules.mjs';

// Trimmed from vgc-zero.kicad_pcb at v3.0.0: the fields the script reads.
const PCB = `
(kicad_pcb
  (footprint "vgc-zero-footprints:ButtonsModule"
    (layer "F.Cu")
    (property "Reference" "U5" (at 0 0 0))
    (property "Value" "BUTTONS_MODULE" (at 0 0 0)))
  (footprint "vgc-zero-footprints:SSD1351_OLED_128x128_WAVESHARE"
    (property "Reference" "U4" (at 0 0 0))
    (property "Value" "DISPLAY_MODULE" (at 0 0 0)))
  (footprint "vgc-zero-footprints:LiPo_LP802540"
    (property "Reference" "BT1" (at 0 0 0))
    (property "Value" "LP802540 800mAh" (at 0 0 0)))
  (footprint "RF_Module:RMC20452T"
    (property "Reference" "U3" (at 0 0 0))
    (property "Value" "RADIO_MODULE" (at 0 0 0)))
  (footprint "Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal"
    (property "Reference" "R3" (at 0 0 0))
    (property "Value" "10k" (at 0 0 0)))
  (footprint "vgc-zero-footprints:UtilityModule"
    (property "Reference" "U6" (at 0 0 0))
    (property "Value" "UTILITY_MODULE" (at 0 0 0)))
  (footprint "vgc-zero-footprints:RP2350-Plus"
    (property "Reference" "U1" (at 0 0 0))
    (property "Value" "RP2350-Plus" (at 0 0 0)))
  (footprint "vgc-zero-footprints:AudioModule"
    (property "Reference" "U2" (at 0 0 0))
    (property "Value" "AUDIO_MODULE" (at 0 0 0)))
)`;

test('parseFootprints reads reference, value and library id', () => {
  const footprints = parseFootprints(PCB);
  assert.equal(footprints.length, 8);
  assert.deepEqual(footprints[0], {
    ref: 'U5',
    value: 'BUTTONS_MODULE',
    footprint: 'vgc-zero-footprints:ButtonsModule',
  });
});

test('moduleName maps module values and footprints to module ids', () => {
  assert.equal(moduleName({ value: 'DISPLAY_MODULE', footprint: 'x:y' }), 'display');
  assert.equal(moduleName({ value: 'BUTTONS_MODULE', footprint: 'x:y' }), 'buttons');
  assert.equal(moduleName({ value: 'AUDIO_MODULE', footprint: 'x:y' }), 'audio');
  assert.equal(moduleName({ value: 'RADIO_MODULE', footprint: 'x:y' }), 'radio');
  assert.equal(moduleName({ value: 'UTILITY_MODULE', footprint: 'x:y' }), 'utility');
  assert.equal(moduleName({ value: 'RP2350-Plus', footprint: 'x:RP2350-Plus' }), 'brain');
  assert.equal(moduleName({ value: 'LP802540 800mAh', footprint: 'x:LiPo_LP802540' }), 'battery');
});

test('moduleName returns null for small parts', () => {
  assert.equal(moduleName({ value: '10k', footprint: 'Resistor_THT:R_Axial' }), null);
});

test('nodeNames covers every required module for the v3.0.0 board', () => {
  const names = nodeNames(parseFootprints(PCB));
  assert.equal(names.get('U4'), 'display');
  assert.equal(names.get('BT1'), 'battery');
  assert.equal(names.has('R3'), false);
  assert.deepEqual([...names.values()].sort(), [...REQUIRED_MODULES].sort());
});

test('nodeNames refuses two parts for one module', () => {
  const twice = parseFootprints(PCB + PCB);
  assert.throws(() => nodeNames(twice), /buttons/);
});
