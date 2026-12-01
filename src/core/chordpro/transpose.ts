import type { ChordProDocument } from "./parser";

const SHARP_NOTES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

const FLAT_NOTES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  "B#": 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  "E#": 5,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

function transposeRoot(root: string, semitones: number, preferFlats?: boolean): string {
  const normalized = root.replace("♭", "b").replace("♯", "#");
  const idx = NOTE_TO_SEMITONE[normalized];
  if (idx === undefined) return root;

  const target = (((idx + semitones) % 12) + 12) % 12;
  const useFlats =
    preferFlats !== undefined
      ? preferFlats
      : normalized.includes("b") || [3, 10].includes(target);

  return useFlats ? FLAT_NOTES[target] : SHARP_NOTES[target];
}

export function transposeChordSymbol(
  chord: string,
  semitones: number
): string {
  if (semitones === 0) return chord;

  // Handle slash chords e.g. G/B or D/F#
  const [main, bass] = chord.split("/");
  const match = main.trim().match(/^([A-G][#b♭♯]?)(.*)$/);
  if (!match) return chord;

  const [, root, suffix] = match;
  const transposedMain = `${transposeRoot(root, semitones)}${suffix}`;

  if (bass) {
    const bassMatch = bass.trim().match(/^([A-G][#b♭♯]?)(.*)$/);
    if (bassMatch) {
      const [, bassRoot, bassRest] = bassMatch;
      return `${transposedMain}/${transposeRoot(bassRoot, semitones)}${bassRest}`;
    }
  }

  return transposedMain;
}

export function transposeChordProDocument(
  doc: ChordProDocument,
  semitones: number
): ChordProDocument {
  if (semitones === 0) return doc;

  return {
    ...doc,
    chords: doc.chords.map((c) => transposeChordSymbol(c, semitones)),
    sections: doc.sections.map((sec) => ({
      ...sec,
      lines: sec.lines.map((line) => ({
        ...line,
        tokens: line.tokens.map((tok) => ({
          ...tok,
          chord: tok.chord ? transposeChordSymbol(tok.chord, semitones) : null,
        })),
      })),
    })),
    bars: doc.bars.map((bar) => ({
      ...bar,
      chord: transposeChordSymbol(bar.chord, semitones),
      tokens: bar.tokens.map((tok) => ({
        ...tok,
        chord: tok.chord ? transposeChordSymbol(tok.chord, semitones) : null,
      })),
    })),
  };
}
