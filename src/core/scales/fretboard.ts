import { Interval, Note, Scale } from "tonal";
import { getTuningById, type InstrumentKey } from "../tunings/presets";

export const SCALE_DEFINITIONS = [
  { id: "major", label: "Major" },
  { id: "minor", label: "Natural Minor" },
  { id: "minor pentatonic", label: "Minor Pentatonic" },
  { id: "major pentatonic", label: "Major Pentatonic" },
  { id: "blues", label: "Blues" },
  { id: "dorian", label: "Dorian" },
  { id: "mixolydian", label: "Mixolydian" },
  { id: "chromatic", label: "Chromatic (All Notes)" },
] as const;

export type ScaleId = (typeof SCALE_DEFINITIONS)[number]["id"];
export type FretboardDisplayMode = "notes" | "degrees" | "caged";

export interface FretCell {
  stringNumber: number;
  stringIndex: number; // 0 = thickest -> N-1 = thinnest
  fret: number;
  noteName: string; // chroma e.g., "C", "Eb"
  fullNote: string; // e.g., "E2", "G4"
  frequencyHz: number;
  isInScale: boolean;
  isRoot: boolean;
  degreeLabel: string | null;
  cagedZone: "C" | "A" | "G" | "E" | "D" | null;
  isCapoBlocked: boolean;
}

export interface FretboardMatrix {
  instrument: InstrumentKey;
  tuningId: string;
  root: string;
  soundingRoot: string;
  scaleId: ScaleId;
  scaleNotes: string[];
  capo: number;
  fretCount: number;
  strings: Array<{
    stringNumber: number;
    openNote: string;
    soundingOpenNote: string;
    cells: FretCell[];
  }>;
}

const CAGED_ORDER: Array<"E" | "D" | "C" | "A" | "G"> = ["E", "D", "C", "A", "G"];

function normalizeChroma(note: string): number {
  const chroma = Note.chroma(note);
  return typeof chroma === "number" ? chroma : 0;
}

function formatDegreeLabel(root: string, note: string): string {
  const interval = Interval.distance(root, note);
  const map: Record<string, string> = {
    "1P": "1",
    "2m": "♭2",
    "2M": "2",
    "2A": "♯2",
    "3m": "♭3",
    "3M": "3",
    "4P": "4",
    "4A": "♯4",
    "5d": "♭5",
    "5P": "5",
    "5A": "♯5",
    "6m": "♭6",
    "6M": "6",
    "7d": "𝄫7",
    "7m": "♭7",
    "7M": "7",
    "8P": "1",
  };
  return map[interval] ?? interval;
}

export function buildFretboardMatrix(params: {
  instrument: InstrumentKey;
  tuningId: string;
  root: string;
  scaleId: ScaleId;
  capo?: number;
  fretCount?: number;
}): FretboardMatrix {
  const {
    instrument,
    tuningId,
    root,
    scaleId,
    capo = 0,
    fretCount = 15,
  } = params;

  const preset =
    getTuningById(tuningId) ??
    getTuningById(instrument === "GUITAR" ? "guitar-standard" : "uke-standard")!;

  // With a virtual capo at fret `capo`, displayed shapes shift up by `capo` frets
  // so sounding key transposes up by `capo` semitones.
  const soundingRoot =
    capo > 0 ? Note.simplify(Note.transpose(root, Interval.fromSemitones(capo))) : root;
  const scaleInfo = Scale.get(`${soundingRoot} ${scaleId}`);
  const scaleNotes = scaleInfo.notes;
  const scaleChromaMap = new Map<number, { note: string; degree: string }>();
  const rootChroma = normalizeChroma(soundingRoot);

  for (const sNote of scaleNotes) {
    const ch = normalizeChroma(sNote);
    if (!scaleChromaMap.has(ch)) {
      scaleChromaMap.set(ch, {
        note: Note.pitchClass(sNote),
        degree: formatDegreeLabel(soundingRoot, sNote),
      });
    }
  }

  // Compute reference root fret on thickest string for CAGED position partitioning
  const lowestStringOpenChroma = normalizeChroma(preset.strings[0].note);
  const rootFretOnBass = (rootChroma - lowestStringOpenChroma + 12) % 12;

  const strings = preset.strings.map((spec, stringIndex) => {
    const openMidi = Note.midi(spec.note) ?? 60;
    const soundingOpenNote = Note.fromMidi(openMidi + capo);
    const cells: FretCell[] = [];

    for (let fret = 0; fret <= fretCount; fret++) {
      const midi = openMidi + fret;
      const fullNote = Note.fromMidi(midi);
      const pitchClass = Note.pitchClass(fullNote);
      const chroma = normalizeChroma(fullNote);
      const scaleMatch = scaleChromaMap.get(chroma);
      const frequencyHz = spec.frequencyHz * Math.pow(2, fret / 12);

      // Partition 15 frets into 5 overlapping CAGED zones relative to bass root
      const relFret = ((fret - rootFretOnBass) % 12 + 12) % 12;
      const zoneIdx = Math.min(4, Math.floor((relFret / 12) * 5));
      const cagedZone = scaleMatch ? CAGED_ORDER[zoneIdx] : null;

      cells.push({
        stringNumber: spec.stringNumber,
        stringIndex,
        fret,
        noteName: scaleMatch?.note ?? pitchClass,
        fullNote,
        frequencyHz,
        isInScale: Boolean(scaleMatch),
        isRoot: chroma === rootChroma,
        degreeLabel: scaleMatch?.degree ?? null,
        cagedZone,
        isCapoBlocked: capo > 0 && fret < capo,
      });
    }

    return {
      stringNumber: spec.stringNumber,
      openNote: spec.note,
      soundingOpenNote,
      cells,
    };
  });

  return {
    instrument,
    tuningId: preset.id,
    root,
    soundingRoot,
    scaleId,
    scaleNotes,
    capo,
    fretCount,
    strings,
  };
}
