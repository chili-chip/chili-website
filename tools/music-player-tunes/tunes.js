// The six demo tunes. Leads are written in eighth notes ("E5:3" = E5 for three eighths, "-" = rest);
// bass and arpeggio come from the chords. One section is four bars, a tune plays A A B A.
export const ALBUMS = [
  { id: 'tide', title: 'Low tide', cover: 'tide' },
  { id: 'bus', title: 'Night bus', cover: 'bus' },
  { id: 'moon', title: 'Moon room', cover: 'moon' },
];

export const TUNES = [
  {
    title: 'Low tide',
    album: 'tide',
    bpm: 84,
    chords: ['C', 'Am', 'F', 'G'],
    a: 'E5:3 D5:1 C5:2 G4:2 | A4:3 C5:1 E5:4 | F5:3 E5:1 D5:2 C5:2 | D5:6 -:2',
    b: 'G5:2 E5:2 C5:2 E5:2 | A5:3 G5:1 E5:4 | F5:2 A5:2 G5:2 F5:2 | D5:4 G4:2 B4:2',
    kick: [0, 5],
    snare: [4],
  },
  {
    title: 'Crab walk',
    album: 'tide',
    bpm: 112,
    chords: ['F', 'Dm', 'Bb', 'C'],
    a: 'F5:1 -:1 A5:1 F5:1 -:1 C5:1 D5:1 F5:1 | D5:1 -:1 F5:1 D5:1 -:1 A4:1 C5:1 D5:1 | Bb4:1 -:1 D5:1 F5:1 -:1 D5:1 F5:1 G5:1 | E5:2 C5:2 G4:2 C5:2',
    b: 'A5:2 G5:1 F5:1 C5:2 F5:2 | A5:2 F5:1 D5:1 A4:2 D5:2 | Bb5:2 A5:1 G5:1 F5:2 D5:2 | C5:1 D5:1 E5:1 G5:1 C5:4',
    kick: [0, 3, 4],
    snare: [2, 6],
  },
  {
    title: 'Night bus',
    album: 'bus',
    bpm: 96,
    chords: ['Am', 'Am', 'F', 'G'],
    a: 'A4:2 C5:2 E5:3 D5:1 | C5:2 A4:2 G4:2 A4:2 | F4:2 A4:2 C5:3 B4:1 | B4:4 D5:4',
    b: 'E5:3 E5:1 G5:2 E5:2 | D5:1 C5:1 A4:4 -:2 | A4:2 C5:2 F5:2 E5:2 | D5:6 B4:2',
    kick: [0, 3, 6],
    snare: [2, 6],
  },
  {
    title: 'Last stop',
    album: 'bus',
    bpm: 76,
    chords: ['Dm', 'Bb', 'F', 'C'],
    a: 'A4:4 D5:4 | F5:3 E5:1 D5:4 | C5:4 A4:4 | G4:6 -:2',
    b: 'F5:4 E5:2 D5:2 | D5:4 Bb4:4 | A4:2 C5:2 F5:4 | E5:8',
    kick: [0],
    snare: [4],
  },
  {
    title: 'Moon room',
    album: 'moon',
    bpm: 70,
    chords: ['Em', 'C', 'G', 'D'],
    a: 'B4:2 E5:2 F#5:2 G5:2 | E5:6 D5:2 | B4:2 D5:2 G5:2 D5:2 | F#5:4 A4:4',
    b: 'G5:4 F#5:2 E5:2 | G5:2 E5:2 C5:4 | D5:4 B4:4 | A4:8',
    kick: [0],
    snare: [],
  },
  {
    title: 'Soft landing',
    album: 'moon',
    bpm: 90,
    chords: ['G', 'Em', 'C', 'D'],
    a: 'D5:2 B4:1 D5:1 G5:4 | E5:2 D5:1 B4:1 G4:4 | E5:2 G5:2 E5:2 C5:2 | D5:4 F#4:2 A4:2',
    b: 'B4:1 D5:1 G5:2 B5:2 A5:2 | G5:4 E5:4 | C5:1 E5:1 G5:2 E5:2 G5:2 | A5:4 F#5:4',
    kick: [0, 5],
    snare: [4],
  },
];

const FORM = ['a', 'a', 'b', 'a'];
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "F#5" to a MIDI note number. */
export function midi(note) {
  const [, letter, accidental, octave] = /^([A-G])([#b]?)(\d)$/.exec(note);
  return SEMITONES[letter] + { '#': 1, b: -1, '': 0 }[accidental] + (Number(octave) + 1) * 12;
}

/** Length of one eighth note in seconds. */
export const eighth = (tune) => 30 / tune.bpm;

/** Seconds: four sections of four bars of eight eighths. */
export const duration = (tune) => FORM.length * 4 * 8 * eighth(tune);

/** Every note of a tune: { voice, at, length } in eighths, plus `note` (MIDI) for pitched voices. */
export function score(tune) {
  const events = [];
  FORM.forEach((part, section) => {
    tune[part].split('|').forEach((text, index) => {
      const bar = (section * 4 + index) * 8;
      let at = bar;
      for (const token of text.trim().split(/\s+/)) {
        const [note, length] = token.split(':');
        if (note !== '-') {
          events.push({ voice: 'lead', at, length: Number(length), note: midi(note) });
        }
        at += Number(length);
      }

      const chord = tune.chords[index];
      const minor = chord.endsWith('m');
      const root = midi(`${chord.replace('m', '')}3`);
      const tones = [0, minor ? 3 : 4, 7, 12];
      events.push({ voice: 'bass', at: bar, length: 3, note: root - 12 });
      events.push({ voice: 'bass', at: bar + 4, length: 2, note: root - 12 });
      events.push({ voice: 'bass', at: bar + 6, length: 2, note: root - 5 });
      for (let step = 0; step < 8; step++) {
        events.push({ voice: 'arp', at: bar + step, length: 1, note: root + tones[[0, 2, 1, 3][step % 4]] });
        events.push({ voice: 'hat', at: bar + step, length: step % 2 ? 0.5 : 1 });
      }
      tune.kick.forEach((step) => events.push({ voice: 'kick', at: bar + step, length: 1 }));
      tune.snare.forEach((step) => events.push({ voice: 'snare', at: bar + step, length: 1 }));
    });
  });
  return events.sort((one, two) => one.at - two.at);
}
