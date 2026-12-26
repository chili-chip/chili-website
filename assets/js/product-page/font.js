// The 32blit SDK's minimal_font (32blit/graphics/font.cpp, MIT), the font the console menus use.
// Characters 0x20 to 0x5f; lower case is drawn as capitals. Six column bytes per glyph, bit 0 at the top.
const COLUMNS =
  '0000000000002e0000000000060006000000143e143e1400042a3e2a1000221008042200142a2a2c1028060000000000' +
  '1c2200000000221c00000000140814000000081c08000000600000000000080808000000200000000000300c02000000' +
  '1c2222221e00023e00000000322a2a2400002a2a2a1600000e10103e10002e2a2a1200003c2a2a2a1200060222120e00' +
  '142a2a2a1600042a2a2a1e00240000000000640000000000081422000000141414000000221408000000022a0a040000' +
  '3c021a2a221e3c1212123e003c2a2a2e10001c22222200003c2222221c003c2a2a2a00003c12121200003c22222a1a00' +
  '3e08083e0000223e220000003022221e00003e080c3200003e20202000003c023c023c003c0202023e001c2222221e00' +
  '3c1212120e001c2222621e003c1212320e00242a2a12000002023e0202001e2020201e000e1020100e003e201e201e00' +
  '3608083600002628281e0000322a2a2600003e2200000000020c30000000223e00000000040204000000202020000000';
const WIDTHS = '3246667233442424635565666622444576656556545556666665666655534344';

const glyph = (char) => {
  const index = char.toUpperCase().charCodeAt(0) - 0x20;
  return index >= 0 && index < WIDTHS.length ? index : 0x1f; // unknown: "?"
};

export function textWidth(text, scale = 1) {
  return [...text].reduce((width, char) => width + Number(WIDTHS[glyph(char)]) * scale, 0);
}

export function drawText(ctx, text, x, y, colour, scale = 1) {
  ctx.fillStyle = colour;
  for (const char of text) {
    const index = glyph(char);
    for (let column = 0; column < 6; column++) {
      const start = (index * 6 + column) * 2;
      const bits = parseInt(COLUMNS.slice(start, start + 2), 16);
      for (let row = 0; row < 8; row++) {
        if (bits & (1 << row)) {
          ctx.fillRect(x + column * scale, y + row * scale, scale, scale);
        }
      }
    }
    x += Number(WIDTHS[index]) * scale;
  }
}
