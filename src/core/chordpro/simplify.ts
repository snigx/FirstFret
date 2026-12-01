import type { InstrumentKey } from "../tunings/presets";
import type { ChordProDocument } from "./parser";

export type ChordSimplificationMode = "easy" | "standard" | "full";

export interface ChordSubstitution {
  original: string;
  simplified: string;
}

const GUITAR_EASY_MAP: Record<string, string> = {
  F: "Fmaj7",
  Fmaj9: "Fmaj7",
  Fm: "Dm",
  Bm: "Bm7",
  Cmaj7: "C",
  Cmaj9: "C",
  Cadd9: "C",
  Dsus4: "D",
  Dsus2: "D",
  Asus2: "A",
  Asus4: "A",
  Esus4: "E",
  Gmaj7: "G",
  Amaj7: "A",
  Dmaj7: "D",
  Em7: "Em",
  Am7: "Am",
  Dm7: "Dm",
  G7: "G",
  G9: "G",
  G13: "G",
  C7: "C",
  A7: "A",
  D7: "D",
  E7: "E",
  B: "B7",
  "F#m": "F#m7",
  "C#m": "C#m7",
};

const UKULELE_EASY_MAP: Record<string, string> = {
  Bb: "Gm7",
  "A#": "Gm7",
  Bbmaj7: "Gm7",
  Bm: "Bm7",
  E: "E7",
  Emaj7: "E7",
  Cmaj7: "C",
  Cadd9: "C",
  Fmaj7: "F",
  Am7: "Am",
  Dm7: "Dm",
  Gsus4: "G",
  G9: "G7",
  G13: "G7",
  D9: "D7",
  B: "Bm7",
};

const STANDARD_SIMPLIFY_MAP: Record<string, string> = {
  Cmaj9: "Cmaj7",
  Fmaj9: "Fmaj7",
  Gmaj9: "Gmaj7",
  G9: "G7",
  G13: "G7",
  C9: "C7",
  D9: "D7",
  A9: "A7",
  E9: "E7",
  B9: "B7",
  Cadd9: "C",
  Gadd9: "G",
  Dadd9: "D",
  Aadd9: "A",
  Dsus4: "D",
  Dsus2: "D",
  Asus2: "A",
  Asus4: "A",
  Esus4: "E",
  Gsus4: "G",
  "Bm7b5": "Bm7",
  "F#m7b5": "F#m7",
};

function normalizeChordToken(symbol: string): string {
  return symbol.trim().replace("♭", "b").replace("♯", "#");
}

function stripSlashBass(symbol: string): string {
  const [main] = symbol.split("/");
  return main.trim();
}

/**
 * Deterministically maps a chord symbol according to Beginner simplification mode:
 * - "full": returns original chord unchanged
 * - "standard": removes altered/extended tensions (9ths/11ths/13ths/add9/sus/slash bass)
 * - "easy": substitutes barre/challenging voicings with beginner open equivalents
 */
export function simplifyChordSymbol(
  symbol: string,
  instrument: InstrumentKey,
  mode: ChordSimplificationMode
): string {
  const trimmed = symbol.trim();
  if (!trimmed || mode === "full") return trimmed;

  const normalized = normalizeChordToken(trimmed);
  const baseChord = stripSlashBass(normalized);

  if (mode === "standard") {
    if (STANDARD_SIMPLIFY_MAP[baseChord]) {
      return STANDARD_SIMPLIFY_MAP[baseChord];
    }
    const extMatch = baseChord.match(/^([A-G][#b]?)(m?)(maj)?(?:9|11|13)$/);
    if (extMatch) {
      const [, root, minor, maj] = extMatch;
      return `${root}${minor}${maj ?? ""}7`;
    }
    return baseChord;
  }

  // Easy mode
  const table = instrument === "UKULELE" ? UKULELE_EASY_MAP : GUITAR_EASY_MAP;
  if (table[baseChord]) {
    return table[baseChord];
  }

  // First apply standard simplification, then check easy table again
  const std = simplifyChordSymbol(baseChord, instrument, "standard");
  if (table[std]) {
    return table[std];
  }

  return std;
}

export function simplifyChordProDocument(
  doc: ChordProDocument,
  instrument: InstrumentKey,
  mode: ChordSimplificationMode
): {
  document: ChordProDocument;
  substitutions: ChordSubstitution[];
} {
  if (mode === "full") {
    return { document: doc, substitutions: [] };
  }

  const subMap = new Map<string, string>();
  const mapChord = (raw: string): string => {
    const next = simplifyChordSymbol(raw, instrument, mode);
    if (next !== raw && !subMap.has(raw)) {
      subMap.set(raw, next);
    }
    return next;
  };

  const uniqueSimplifiedChords: string[] = [];
  for (const ch of doc.chords) {
    const mapped = mapChord(ch);
    if (!uniqueSimplifiedChords.includes(mapped)) {
      uniqueSimplifiedChords.push(mapped);
    }
  }

  const nextDoc: ChordProDocument = {
    ...doc,
    chords: uniqueSimplifiedChords,
    sections: doc.sections.map((sec) => ({
      ...sec,
      lines: sec.lines.map((line) => ({
        ...line,
        tokens: line.tokens.map((tok) => ({
          ...tok,
          chord: tok.chord ? mapChord(tok.chord) : null,
        })),
      })),
    })),
    bars: doc.bars.map((bar) => ({
      ...bar,
      chord: mapChord(bar.chord),
      tokens: bar.tokens.map((tok) => ({
        ...tok,
        chord: tok.chord ? mapChord(tok.chord) : null,
      })),
    })),
  };

  const substitutions: ChordSubstitution[] = Array.from(subMap.entries()).map(
    ([original, simplified]) => ({ original, simplified })
  );

  return { document: nextDoc, substitutions };
}

export function getEffectiveChordsForSimplification(
  requiredChords: string[],
  instrument: InstrumentKey,
  mode: ChordSimplificationMode
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const chord of requiredChords) {
    const simplified = simplifyChordSymbol(chord, instrument, mode);
    if (!seen.has(simplified)) {
      seen.add(simplified);
      out.push(simplified);
    }
  }
  return out;
}
