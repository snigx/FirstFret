import { getTuningById, type InstrumentKey, type TuningPreset } from "../tunings/presets";

export interface RawChordPosition {
  frets: number[];
  fingers: number[];
  baseFret: number;
  barres: number[];
  capo?: boolean;
  midi?: number[];
}

interface RawChordEntry {
  key: string;
  suffix: string;
  positions: RawChordPosition[];
}

interface RawChordDb {
  keys: string[];
  suffixes: string[];
  chords: Record<string, RawChordEntry[]>;
}

let cachedGuitarDb: RawChordDb | null = null;
let cachedUkuleleDb: RawChordDb | null = null;

function getGuitarDb(): RawChordDb {
  if (!cachedGuitarDb) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedGuitarDb = require("@tombatossals/chords-db/lib/guitar.json") as RawChordDb;
  }
  return cachedGuitarDb;
}

function getUkuleleDb(): RawChordDb {
  if (!cachedUkuleleDb) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedUkuleleDb = require("@tombatossals/chords-db/lib/ukulele.json") as RawChordDb;
  }
  return cachedUkuleleDb;
}

export const CHORD_ROOTS = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

export type ChordRoot = (typeof CHORD_ROOTS)[number];

export const CHORD_QUALITIES = [
  { id: "major", label: "Major", suffixDisplay: "" },
  { id: "minor", label: "Minor", suffixDisplay: "m" },
  { id: "7", label: "7", suffixDisplay: "7" },
  { id: "maj7", label: "Maj7", suffixDisplay: "maj7" },
  { id: "m7", label: "m7", suffixDisplay: "m7" },
  { id: "sus2", label: "sus2", suffixDisplay: "sus2" },
  { id: "sus4", label: "sus4", suffixDisplay: "sus4" },
  { id: "dim", label: "dim", suffixDisplay: "dim" },
  { id: "5", label: "5 (Power)", suffixDisplay: "5" },
] as const;

export type ChordQualityId = (typeof CHORD_QUALITIES)[number]["id"];

export interface ChordVoicing {
  symbol: string;
  root: string;
  quality: string;
  instrument: InstrumentKey;
  tuningId: string;
  frets: number[]; // Thickest -> thinnest (-1 mute, 0 open, >0 relative to baseFret)
  fingers: number[];
  baseFret: number;
  barres: number[];
}

export interface StringSoundSpec {
  stringNumber: number;
  fret: number; // Absolute fret (-1 if muted)
  frequencyHz: number | null;
  noteName: string | null;
}

const GUITAR_DB_KEY_MAP: Record<string, string> = {
  C: "C",
  "C#": "Csharp",
  Db: "Csharp",
  D: "D",
  "D#": "Eb",
  Eb: "Eb",
  E: "E",
  F: "F",
  "F#": "Fsharp",
  Gb: "Fsharp",
  G: "G",
  "G#": "Ab",
  Ab: "Ab",
  A: "A",
  "A#": "Bb",
  Bb: "Bb",
  B: "B",
};

const UKE_DB_KEY_MAP: Record<string, string> = {
  C: "C",
  "C#": "Db",
  Db: "Db",
  D: "D",
  "D#": "Eb",
  Eb: "Eb",
  E: "E",
  F: "F",
  "F#": "Gb",
  Gb: "Gb",
  G: "G",
  "G#": "Ab",
  Ab: "Ab",
  A: "A",
  "A#": "Bb",
  Bb: "Bb",
  B: "B",
};

const POWER_CHORD_SHAPES: Record<string, RawChordPosition[]> = {
  E5: [
    { frets: [0, 2, 2, -1, -1, -1], fingers: [0, 1, 2, 0, 0, 0], baseFret: 1, barres: [] },
    { frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 7, barres: [] },
  ],
  F5: [{ frets: [1, 3, 3, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 1, barres: [] }],
  "F#5": [{ frets: [1, 3, 3, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 2, barres: [] }],
  G5: [{ frets: [1, 3, 3, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 3, barres: [] }],
  Ab5: [{ frets: [1, 3, 3, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 4, barres: [] }],
  A5: [
    { frets: [-1, 0, 2, 2, -1, -1], fingers: [0, 0, 1, 2, 0, 0], baseFret: 1, barres: [] },
    { frets: [1, 3, 3, -1, -1, -1], fingers: [1, 3, 4, 0, 0, 0], baseFret: 5, barres: [] },
  ],
  Bb5: [{ frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 1, barres: [] }],
  B5: [{ frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 2, barres: [] }],
  C5: [{ frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 3, barres: [] }],
  "C#5": [{ frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 4, barres: [] }],
  D5: [
    { frets: [-1, -1, 0, 2, 3, -1], fingers: [0, 0, 0, 1, 2, 0], baseFret: 1, barres: [] },
    { frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 5, barres: [] },
  ],
  Eb5: [{ frets: [-1, 1, 3, 3, -1, -1], fingers: [0, 1, 3, 4, 0, 0], baseFret: 6, barres: [] }],
};

const CHROMATIC_SHARPS = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];

/**
 * Canonical standard beginner voicings prioritized as Voicing #1 for common Guitar chords
 * so first-time learners always see standard open / root-position shapes before inversions.
 */
const CANONICAL_GUITAR_VOICINGS: Record<string, RawChordPosition> = {
  C: { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1, barres: [] },
  Cm: { frets: [-1, 1, 3, 3, 2, 1], fingers: [0, 1, 3, 4, 2, 1], baseFret: 3, barres: [1] },
  Cmaj7: { frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1, barres: [] },
  G: { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], baseFret: 1, barres: [] },
  D: { frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], baseFret: 1, barres: [] },
  Dm: { frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1, barres: [] },
  E: { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], baseFret: 1, barres: [] },
  Em: { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], baseFret: 1, barres: [] },
  A: { frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], baseFret: 1, barres: [] },
  Am: { frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], baseFret: 1, barres: [] },
  F: { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], baseFret: 1, barres: [1] },
  Fmaj7: { frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], baseFret: 1, barres: [] },
  Bm: { frets: [-1, 1, 3, 3, 2, 1], fingers: [0, 1, 3, 4, 2, 1], baseFret: 2, barres: [1] },
  Bm7: { frets: [-1, 2, 0, 2, 0, 2], fingers: [0, 1, 0, 2, 0, 3], baseFret: 1, barres: [] },
};

function prioritizeCanonicalPosition(
  symbol: string,
  positions: RawChordPosition[],
  instrument: InstrumentKey
): RawChordPosition[] {
  if (instrument !== "GUITAR") return positions;
  const preferred = CANONICAL_GUITAR_VOICINGS[symbol];
  if (!preferred) return positions;

  const sameShape = (a: RawChordPosition, b: RawChordPosition) =>
    (a.baseFret ?? 1) === (b.baseFret ?? 1) &&
    a.frets.length === b.frets.length &&
    a.frets.every((f, idx) => f === b.frets[idx]);

  const matched = positions.find((p) => sameShape(p, preferred));
  const rest = positions.filter((p) => !sameShape(p, preferred));
  return [matched ?? preferred, ...rest];
}

export function formatChordSymbol(root: string, quality: string): string {
  if (quality === "major") return root;
  if (quality === "minor") return `${root}m`;
  return `${root}${quality}`;
}

export function parseChordSymbol(symbol: string): {
  root: string;
  quality: string;
} {
  const cleaned = symbol.trim().replace("♭", "b").replace("♯", "#");
  const match = cleaned.match(/^([A-G][#b]?)(.*)$/);
  if (!match) {
    return { root: "C", quality: "major" };
  }
  const [, rawRoot, rawSuffix] = match;
  let quality = rawSuffix;
  if (rawSuffix === "" || rawSuffix === "maj") quality = "major";
  else if (rawSuffix === "m" || rawSuffix === "min") quality = "minor";
  return { root: rawRoot, quality };
}

function getRawPositions(
  root: string,
  quality: string,
  instrument: InstrumentKey,
  tuningId: string
): RawChordPosition[] {
  if (instrument === "GUITAR") {
    const db = getGuitarDb();
    if (quality === "5") {
      const symbol = `${root}5`;
      if (POWER_CHORD_SHAPES[symbol]) return POWER_CHORD_SHAPES[symbol];
    }
    const dbKey = GUITAR_DB_KEY_MAP[root] ?? "C";
    const entries = db.chords[dbKey] ?? [];
    const found = entries.find((e) => e.suffix === quality);
    if (found) return found.positions;
  } else {
    // Baritone Ukulele (D3-G3-B3-E4) uses top 4 strings of Guitar shapes where >= 3 strings ring
    if (tuningId === "uke-baritone") {
      const guitarDb = getGuitarDb();
      const dbKey = GUITAR_DB_KEY_MAP[root] ?? "C";
      const entries = guitarDb.chords[dbKey] ?? [];
      const found = entries.find((e) => e.suffix === quality);
      if (found) {
        const adapted = found.positions
          .map((pos) => {
            const top4Frets = pos.frets.slice(2);
            const top4Fingers = pos.fingers.slice(2);
            const soundingCount = top4Frets.filter((f) => f >= 0).length;
            if (soundingCount < 3) return null;
            return {
              ...pos,
              frets: top4Frets,
              fingers: top4Fingers,
              barres: pos.barres.filter((b) =>
                top4Frets.some((f) => f === b)
              ),
            } satisfies RawChordPosition;
          })
          .filter((p): p is RawChordPosition => p !== null);
        if (adapted.length > 0) return adapted;
      }
    }

    const dbKey = UKE_DB_KEY_MAP[root] ?? "C";
    const entries = getUkuleleDb().chords[dbKey] ?? [];
    const found = entries.find((e) => e.suffix === quality);
    if (found) return found.positions;
  }

  // Fallback only for known guitar suffix aliases without corrupting minor/altered chords to major
  if (instrument === "GUITAR") {
    const dbKey = GUITAR_DB_KEY_MAP[root] ?? "C";
    const entries = getGuitarDb().chords[dbKey] ?? [];
    const fallbackSuffix =
      quality === "m7b5" ? "m7b5" : quality === "dim7" ? "dim" : null;
    if (fallbackSuffix) {
      const fallback = entries.find((e) => e.suffix === fallbackSuffix);
      if (fallback) return fallback.positions;
    }
  }
  return [];
}

export function getChordVoicings(
  symbol: string,
  instrument: InstrumentKey,
  tuningId?: string
): ChordVoicing[] {
  const { root, quality } = parseChordSymbol(symbol);
  const resolvedTuningId =
    tuningId ?? (instrument === "GUITAR" ? "guitar-standard" : "uke-standard");
  const formattedSymbol = formatChordSymbol(root, quality);
  const rawPositions = getRawPositions(
    root,
    quality,
    instrument,
    resolvedTuningId
  );
  const positions = prioritizeCanonicalPosition(
    formattedSymbol,
    rawPositions,
    instrument
  );

  return positions.map((pos) => ({
    symbol: formattedSymbol,
    root,
    quality,
    instrument,
    tuningId: resolvedTuningId,
    frets: pos.frets,
    fingers: pos.fingers,
    baseFret: pos.baseFret ?? 1,
    barres: pos.barres ?? [],
  }));
}

export const BEGINNER_ESSENTIAL_SYMBOLS: Record<InstrumentKey, readonly string[]> = {
  GUITAR: ["G", "C", "D", "E", "A", "Em", "Am", "Dm"],
  UKULELE: ["C", "F", "G", "A", "D", "Am", "Em", "Dm", "G7"],
};

const COMMON_SONG_SYMBOLS: Record<InstrumentKey, readonly string[]> = {
  GUITAR: ["F", "Bm", "Cmaj7", "Fmaj7", "G7", "D7", "A7", "E7", "C7", "B7"],
  UKULELE: ["Bb", "E", "Bm", "C7", "F7", "A7", "D7", "E7", "Cmaj7", "Fmaj7"],
};

const QUALITY_ORDER = [
  "major",
  "minor",
  "7",
  "maj7",
  "m7",
  "sus2",
  "sus4",
  "5",
  "dim",
] as const;

const NATURAL_ROOT_ORDER = ["C", "D", "E", "F", "G", "A", "B"] as const;

export type ChordSortMode = "usage" | "major-first" | "alpha";

function getRootNaturalRank(root: string): number {
  const natIdx = NATURAL_ROOT_ORDER.indexOf(
    root as (typeof NATURAL_ROOT_ORDER)[number]
  );
  if (natIdx >= 0) return natIdx;
  const fullIdx = CHORD_ROOTS.indexOf(root as ChordRoot);
  return 20 + (fullIdx >= 0 ? fullIdx : 99);
}

function getQualityRank(quality: string): number {
  const idx = QUALITY_ORDER.indexOf(quality as (typeof QUALITY_ORDER)[number]);
  return idx >= 0 ? idx : 99;
}

/**
 * Sorts chords in practical beginner/songwriting order:
 * Tier 1 Essentials -> Tier 2 Common -> Remaining by quality with natural roots before sharps/flats.
 */
export function sortChordsByUsage(
  chords: ChordVoicing[],
  instrument: InstrumentKey
): ChordVoicing[] {
  const tier1 = BEGINNER_ESSENTIAL_SYMBOLS[instrument];
  const tier2 = COMMON_SONG_SYMBOLS[instrument];

  const rankOf = (c: ChordVoicing): [number, number, number] => {
    const t1 = tier1.indexOf(c.symbol);
    if (t1 >= 0) return [0, t1, 0];
    const t2 = tier2.indexOf(c.symbol);
    if (t2 >= 0) return [1, t2, 0];
    return [2, getQualityRank(c.quality), getRootNaturalRank(c.root)];
  };

  return [...chords].sort((a, b) => {
    const [ta, qa, ra] = rankOf(a);
    const [tb, qb, rb] = rankOf(b);
    return ta - tb || qa - qb || ra - rb;
  });
}

export function getAllChordsForFilter(params: {
  instrument: InstrumentKey;
  tuningId: string;
  root?: string;
  quality?: string;
  qualities?: string[];
  query?: string;
  sortBy?: ChordSortMode;
}): ChordVoicing[] {
  const {
    instrument,
    tuningId,
    root,
    quality,
    qualities: qualityList,
    query,
    sortBy = "usage",
  } = params;
  const roots = root && root !== "ALL" ? [root] : [...CHORD_ROOTS];
  const qualities =
    qualityList && qualityList.length > 0
      ? qualityList
      : quality && quality !== "ALL"
        ? [quality]
        : CHORD_QUALITIES.map((q) => q.id);

  const normalizedQuery = query?.trim().toLowerCase() ?? "";
  const results: ChordVoicing[] = [];

  for (const r of roots) {
    for (const q of qualities) {
      const symbol = formatChordSymbol(r, q);
      if (
        normalizedQuery &&
        !symbol.toLowerCase().includes(normalizedQuery)
      ) {
        continue;
      }
      const voicings = getChordVoicings(symbol, instrument, tuningId);
      if (voicings.length > 0) {
        results.push(voicings[0]);
      }
    }
  }

  if (sortBy === "alpha") {
    return results;
  }
  if (sortBy === "major-first") {
    return [...results].sort((a, b) => {
      const qDiff = getQualityRank(a.quality) - getQualityRank(b.quality);
      if (qDiff !== 0) return qDiff;
      return getRootNaturalRank(a.root) - getRootNaturalRank(b.root);
    });
  }
  return sortChordsByUsage(results, instrument);
}

/**
 * Computes exact sounding frequencies (Hz) for every string in a voicing,
 * honoring Guitar alternate tunings and Ukulele High-G vs Low-G vs Baritone!
 */
export function getVoicingSoundSpecs(
  voicing: Pick<ChordVoicing, "frets" | "baseFret" | "instrument" | "tuningId">
): StringSoundSpec[] {
  const preset: TuningPreset | undefined = getTuningById(voicing.tuningId);
  const strings =
    preset?.strings ??
    getTuningById(
      voicing.instrument === "GUITAR" ? "guitar-standard" : "uke-standard"
    )!.strings;

  const baseOffset = Math.max(0, (voicing.baseFret ?? 1) - 1);

  return strings.map((spec, idx) => {
    const rawFret = voicing.frets[idx] ?? -1;
    if (rawFret < 0) {
      return {
        stringNumber: spec.stringNumber,
        fret: -1,
        frequencyHz: null,
        noteName: null,
      };
    }

    const absFret = rawFret === 0 ? 0 : rawFret + baseOffset;
    const frequencyHz = spec.frequencyHz * Math.pow(2, absFret / 12);
    const midi = Math.round(69 + 12 * Math.log2(frequencyHz / 440));
    const chroma = CHROMATIC_SHARPS[((midi % 12) + 12) % 12];
    const octave = Math.floor(midi / 12) - 1;

    return {
      stringNumber: spec.stringNumber,
      fret: absFret,
      frequencyHz,
      noteName: `${chroma}${octave}`,
    };
  });
}

/**
 * Converts a ChordVoicing to svguitar's { fingers, barres, position } schema.
 * Note: svguitar string numbers go 1 (thinnest) .. N (thickest).
 */
export function toSvguitarChordData(voicing: ChordVoicing) {
  const numStrings = voicing.frets.length;
  const fingers: Array<[number, number | "x", string?]> = [];

  for (let idx = 0; idx < numStrings; idx++) {
    const svString = numStrings - idx;
    const fret = voicing.frets[idx];
    const fingerNum = voicing.fingers[idx];

    if (fret < 0) {
      fingers.push([svString, "x"]);
    } else if (fret === 0) {
      fingers.push([svString, 0]);
    } else {
      fingers.push([
        svString,
        fret,
        fingerNum && fingerNum > 0 ? String(fingerNum) : undefined,
      ]);
    }
  }

  const barres = (voicing.barres ?? [])
    .map((barreFret) => {
      const indices: number[] = [];
      for (let i = 0; i < numStrings; i++) {
        if (voicing.frets[i] === barreFret) {
          indices.push(i);
        }
      }
      if (indices.length < 2) return null;
      const fromString = numStrings - indices[0];
      const toString = numStrings - indices[indices.length - 1];
      return {
        fromString,
        toString,
        fret: barreFret,
      };
    })
    .filter((b): b is { fromString: number; toString: number; fret: number } => b !== null);

  return {
    fingers,
    barres,
    position: voicing.baseFret > 1 ? voicing.baseFret : 1,
    title: voicing.symbol,
  };
}
