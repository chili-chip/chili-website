// The loops you can start from, in the text form of parseLoop (toy.js). One line per track:
// kick, snare, hat, clap, bass, lead, sample A (slot numbers), sample B (notes).
// Notes are semitones: 0 to 9, then a to z.
import { parseLoop } from './toy.js';

const loop = (tempo, ...tracks) => parseLoop(`${tempo}.${tracks.join('')}`);

export const LOOPS = {
  bus: loop(
    108,
    '0---0---0--00---',
    '----0-------0---',
    '--0---0---0---00',
    '-------0-----0--',
    '0--0--5-0-7a--5-',
    'h-m---j-h---cf--',
    '0---------0-----',
    '----c--h----j-h-',
  ),
  arcade: loop(
    132,
    '0---0---0---0---',
    '----0-------0--0',
    '0-0-0-0-0-0-0-0-',
    '------------0---',
    '0-c-0-c-7-j-5-h-',
    'o-m-h---m-h-c---',
    '--------------1-',
    '----h-------o---',
  ),
  soup: loop(
    76,
    '0------0--0-----',
    '----0-------0---',
    '0-00--0-0-00--0-',
    '---------------0',
    '0-----0---7---5-',
    '--h-----j---c---',
    '------2---------',
    'c-------7--5----',
  ),
};
