// The 2.0" TFT panel is glued to the casing, not soldered to the board, so the
// KiCad export of v4.0.0 and later has no screen. Add a plain panel box where
// the board docs place it (vgc-zero-hardware docs/revisions.md, v4.0.0 layout).
import { Matrix4, Vector3 } from 'three';

/** ER-TFT020-3, 2.0" 320 x 240. Outline in board mm from the top-left corner. */
export const ER_TFT020_3 = {
  x: [1.1, 48.9],
  y: [4.0, 38.6],
  thickness: 2.0,
  active: [40.64, 30.48],
};

/** The panel to add for this board, or null when the display brings its own. */
export function panelFor(footprints) {
  const display = footprints.find((f) => f.value === 'DISPLAY_MODULE');
  return display?.footprint.endsWith(':ChiliDisplayModule_Host') ? ER_TFT020_3 : null;
}

/**
 * Bezel and active area boxes in KiCad glTF space (metres, board in the XZ
 * plane, front towards +y). corner: board top-left; base: height of the
 * panel's back (the top of the display module).
 */
export function panelBoxes(corner, base, panel) {
  const mm = 0.001;
  const top = base + panel.thickness * mm;
  const bezel = {
    min: [corner.x + panel.x[0] * mm, base, corner.z + panel.y[0] * mm],
    max: [corner.x + panel.x[1] * mm, top, corner.z + panel.y[1] * mm],
  };
  const cx = (bezel.min[0] + bezel.max[0]) / 2;
  const cz = (bezel.min[2] + bezel.max[2]) / 2;
  const [w, h] = panel.active.map((v) => (v * mm) / 2);
  const screen = { min: [cx - w, top, cz - h], max: [cx + w, top, cz + h] };
  return { bezel, screen };
}

/** Add the bezel (a box) and the active area (a quad) under the display node. */
export function addPanel(doc, display, { bezel, screen }) {
  const toLocal = new Matrix4().fromArray(display.getWorldMatrix()).invert();
  const buffer = doc.getRoot().listBuffers()[0];
  const material = (name, rgb, roughness) =>
    doc
      .createMaterial(name)
      .setBaseColorFactor([...rgb, 1])
      .setMetallicFactor(0)
      .setRoughnessFactor(roughness);

  const mesh = (box, faces, mat) => {
    const corners = [];
    for (const x of [box.min[0], box.max[0]])
      for (const y of [box.min[1], box.max[1]])
        for (const z of [box.min[2], box.max[2]])
          corners.push(...new Vector3(x, y, z).applyMatrix4(toLocal).toArray());
    const position = doc.createAccessor().setType('VEC3').setArray(new Float32Array(corners)).setBuffer(buffer);
    const indices = doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(faces)).setBuffer(buffer);
    const primitive = doc.createPrimitive().setAttribute('POSITION', position).setIndices(indices).setMaterial(mat);
    display.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)));
  };

  // Corner index = x * 4 + y * 2 + z (0 = min, 1 = max); faces wind outwards.
  const BOX = [
    0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, // -x, +x
    0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, // -y, +y
    0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3, // -z, +z
  ];
  const TOP = [2, 3, 7, 2, 7, 6];
  mesh(bezel, BOX, material('panel', [0.08, 0.08, 0.09], 0.5));
  mesh(screen, TOP, material('screen', [0.01, 0.01, 0.012], 0.2));
}
