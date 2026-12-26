// A .blit file for the web console's OS to list: the game header and the game's metadata, no code.
// The OS reads the title, icon and cover from it; the page runs the game's web build when it is launched.
// Usage: node stub.mjs <metadata file from `32blit metadata --metadata-file`> <out.blit>
import { readFileSync, writeFileSync } from 'node:fs';

const BLIT_GAME_MAGIC = 0x54494c42; // "BLIT"
const HEADER_SIZE = 28; // BlitGameHeader in launcher-shared/executable.hpp, 32-bit pointers

export function stub(metadata) {
  if (metadata.subarray(0, 8).toString() !== 'BLITMETA') {
    throw new Error('not a 32blit metadata file');
  }
  const header = Buffer.alloc(HEADER_SIZE);
  header.writeUInt32LE(BLIT_GAME_MAGIC, 0);
  header.writeUInt32LE(HEADER_SIZE, 16); // end: the metadata follows the header
  return Buffer.concat([header, metadata]);
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [metadata, out] = process.argv.slice(2);
  writeFileSync(out, stub(readFileSync(metadata)));
}
