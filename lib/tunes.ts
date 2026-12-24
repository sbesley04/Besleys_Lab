// The jukebox's three tunes, as notes. Pure data and arithmetic, so the tests
// can check that every bar adds up; lib/jukebox.ts turns them into sound.
//
// A part is a string of bars split by "|". Each note is a name, an octave, and
// how many sixteenths it lasts: "E5 2" is written E5:2, a rest is -:2, and a
// length of one is left off. Notes joined with "+" sound together. All three
// were written before 1903 and are long out of copyright.

export interface Tune {
  id: string;
  title: string;
  by: string;
  /** Seconds in one sixteenth. */
  step: number;
  /** Sixteenths in a bar. */
  bar: number;
  melody: string;
  bass: string;
}

const RAG = "E4 C5:2 E4 C5:2 E4 C5 | C5:4 - C5 D5 D#5 | E5 C5 D5 E5:2 B4 D5:2";
const GYM = "-:4 F#5:4 A5:4 | G5:4 F#5:4 C#5:4 | B4:4 C#5:4 D5:4 | A4:12";
const GYM_BASS = "G2:4 B3+D4+F#4:8 | D2:4 A3+C#4+F#4:8";

export const TUNES: Tune[] = [
  {
    id: "entertainer", title: "The Entertainer", by: "Scott Joplin, 1902", step: 0.15, bar: 8,
    melody: `${RAG} | C5:6 D4 D#4 | E4 C5:2 E4 C5:2 E4 C5 | C5:4 -:2 A4 G4 | F#4 A4 C5 E5:2 D5 C5 A4 | D5:6 D4 D#4
      | ${RAG} | C5:6 C5 D5 | E5 C5 D5 E5:2 C5 D5 C5 | E5 C5 D5 E5:2 C5 D5 C5 | E5 C5 D5 E5:2 B4 D5:2 | C5:6 D4 D#4`,
    bass: `C3:2 E3+G3+C4:2 G2:2 E3+G3+C4:2 | F2:2 A3+C4:2 E2:2 G3+C4:2 | G2:2 E3+G3+C4:2 G2:2 F3+G3+B3:2 | C3:2 E3+G3:2 C3:4
      | C3:2 E3+G3+C4:2 G2:2 E3+G3+C4:2 | C3:2 E3+G3+C4:2 A2:2 E3+G3:2 | D3:2 F#3+A3+C4:2 A2:2 F#3+A3+C4:2 | G2:2 F3+G3+B3:2 G2:4
      | C3:2 E3+G3+C4:2 G2:2 E3+G3+C4:2 | F2:2 A3+C4:2 E2:2 G3+C4:2 | G2:2 E3+G3+C4:2 G2:2 F3+G3+B3:2 | C3:2 E3+G3:2 C3:4
      | C3:2 E3+G3+C4:2 A#2:2 E3+G3+C4:2 | A2:2 F3+A3+C4:2 G#2:2 F3+C4:2 | G2:2 E3+G3+C4:2 G2:2 F3+G3+B3:2 | C3:2 E3+G3:2 C3:4`,
  },
  {
    id: "gymnopedie", title: "Gymnopédie No. 1", by: "Erik Satie, 1888", step: 0.2, bar: 12,
    melody: `-:12 | -:12 | -:12 | -:12 | ${GYM} | F#4:12 | F#4:12 | F#4:12 | F#4:12 | ${GYM} | C#5:12 | F#5:12 | E5:12 | E5:12`,
    bass: Array.from({ length: 10 }, () => GYM_BASS).join(" | "),
  },
  {
    id: "elise", title: "Für Elise", by: "Ludwig van Beethoven, 1810", step: 0.17, bar: 6,
    melody: `-:4 E5 D#5
      | E5 D#5 E5 B4 D5 C5 | A4:2 - C4 E4 A4 | B4:2 - E4 G#4 B4 | C5:2 - E4 E5 D#5
      | E5 D#5 E5 B4 D5 C5 | A4:2 - C4 E4 A4 | B4:2 - E4 C5 B4 | A4:2 - B4 C5 D5
      | E5:3 G4 F5 E5 | D5:3 F4 E5 D5 | C5:3 E4 D5 C5 | B4:2 - E4 E5 -
      | - E5 E6 -:2 D#5 | E5 -:2 D#5 E5 D#5
      | E5 D#5 E5 B4 D5 C5 | A4:2 - C4 E4 A4 | B4:2 - E4 G#4 B4 | C5:2 - E4 E5 D#5
      | E5 D#5 E5 B4 D5 C5 | A4:2 - C4 E4 A4 | B4:2 - E4 C5 B4 | A4:6`,
    bass: `-:6
      | -:6 | A2 E3 A3 -:3 | E2 E3 G#3 -:3 | A2 E3 A3 -:3
      | -:6 | A2 E3 A3 -:3 | E2 E3 G#3 -:3 | A2 E3 A3 -:3
      | C3 G3 C4 -:3 | G2 G3 B3 -:3 | A2 E3 A3 -:3 | E2 E3 E4 -:3
      | -:6 | -:6
      | -:6 | A2 E3 A3 -:3 | E2 E3 G#3 -:3 | A2 E3 A3 -:3
      | -:6 | A2 E3 A3 -:3 | E2 E3 G#3 -:3 | A2 E3 A3 -:3`,
  },
];

export interface Note {
  /** Sixteenths from the start of the tune. */
  at: number;
  length: number;
  /** Hertz; more than one for a chord, none for a rest. */
  pitches: number[];
}

const SEMITONE: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

/** "A4" → 440. */
export function hertz(name: string): number {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: ${name}`);
  return 440 * 2 ** ((SEMITONE[m[1]] - 9) / 12 + (Number(m[2]) - 4));
}

export function parsePart(part: string): Note[][] {
  let at = 0;
  return part.split("|").map((bar) =>
    bar.trim().split(/\s+/).map((token) => {
      const [name, length = "1"] = token.split(":");
      const note = { at, length: Number(length), pitches: name === "-" ? [] : name.split("+").map(hertz) };
      at += note.length;
      return note;
    }),
  );
}

/** Every sounding note in order, and how long one time through lasts. */
export function score(tune: Tune): { notes: (Note & { part: "melody" | "bass" })[]; length: number } {
  const melody = parsePart(tune.melody);
  const notes = [
    ...melody.flat().map((n) => ({ ...n, part: "melody" as const })),
    ...parsePart(tune.bass).flat().map((n) => ({ ...n, part: "bass" as const })),
  ].filter((n) => n.pitches.length > 0).sort((a, b) => a.at - b.at);
  return { notes, length: melody.length * tune.bar };
}
