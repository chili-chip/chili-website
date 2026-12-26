// Which KiCad footprint is which console module.
// The console page finds modules by these node names, so they are a contract:
// rename one here and the page must change too. No dots: three.js strips them
// from node names when it loads a glTF.

/** Every board release must have each of these. */
export const REQUIRED_MODULES = [
  'display',
  'buttons',
  'brain',
  'audio',
  'radio',
  'utility',
  'battery',
];

/** Node name for the bare PCB and the small parts left on it. */
export const BOARD = 'board';

const BY_VALUE = {
  DISPLAY_MODULE: 'display',
  BUTTONS_MODULE: 'buttons',
  AUDIO_MODULE: 'audio',
  RADIO_MODULE: 'radio',
  UTILITY_MODULE: 'utility',
};

const BY_FOOTPRINT = [
  [/RP2350/i, 'brain'],
  [/LiPo/i, 'battery'],
];

/** Reference, value and library id of every footprint in a .kicad_pcb file. */
export function parseFootprints(pcb) {
  const footprints = [];
  const starts = [...pcb.matchAll(/\(footprint "([^"]+)"/g)];
  starts.forEach((start, i) => {
    const body = pcb.slice(start.index, starts[i + 1]?.index ?? pcb.length);
    const ref = body.match(/\(property "Reference" "([^"]*)"/)?.[1];
    const value = body.match(/\(property "Value" "([^"]*)"/)?.[1];
    if (ref) {
      footprints.push({ ref, value: value ?? '', footprint: start[1] });
    }
  });
  return footprints;
}

/** The module id for a footprint, or null for parts that stay on the board. */
export function moduleName({ value, footprint }) {
  if (BY_VALUE[value]) {
    return BY_VALUE[value];
  }
  for (const [pattern, name] of BY_FOOTPRINT) {
    if (pattern.test(footprint)) {
      return name;
    }
  }
  return null;
}

/** Map of KiCad reference (U4) to node name (display). */
export function nodeNames(footprints) {
  const names = new Map();
  const seen = new Map();
  for (const footprint of footprints) {
    const name = moduleName(footprint);
    if (!name) {
      continue;
    }
    if (seen.has(name)) {
      throw new Error(`${name} matches both ${seen.get(name)} and ${footprint.ref}`);
    }
    seen.set(name, footprint.ref);
    names.set(footprint.ref, name);
  }
  return names;
}
