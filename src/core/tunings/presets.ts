export type InstrumentKey = "GUITAR" | "UKULELE";
export type DifficultyLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export interface StringSpec {
  stringNumber: number; // Thickest to thinnest (Guitar 6->1, Ukulele 4->1)
  note: string;         // e.g., "E2", "G4"
  frequencyHz: number;  // Exact 12-TET A4=440Hz
}

export interface TuningPreset {
  id: string;
  instrument: InstrumentKey;
  name: string;
  shortName: string;
  isReEntrant?: boolean;
  ukuleleType?: "HIGH_G" | "LOW_G" | "BARITONE";
  strings: StringSpec[];
}

export const TUNING_PRESETS: TuningPreset[] = [
  {
    id: "guitar-standard",
    instrument: "GUITAR",
    name: "Standard (EADGBE)",
    shortName: "Standard",
    strings: [
      { stringNumber: 6, note: "E2", frequencyHz: 82.41 },
      { stringNumber: 5, note: "A2", frequencyHz: 110.0 },
      { stringNumber: 4, note: "D3", frequencyHz: 146.83 },
      { stringNumber: 3, note: "G3", frequencyHz: 196.0 },
      { stringNumber: 2, note: "B3", frequencyHz: 246.94 },
      { stringNumber: 1, note: "E4", frequencyHz: 329.63 },
    ],
  },
  {
    id: "guitar-drop-d",
    instrument: "GUITAR",
    name: "Drop D (DADGBE)",
    shortName: "Drop D",
    strings: [
      { stringNumber: 6, note: "D2", frequencyHz: 73.42 },
      { stringNumber: 5, note: "A2", frequencyHz: 110.0 },
      { stringNumber: 4, note: "D3", frequencyHz: 146.83 },
      { stringNumber: 3, note: "G3", frequencyHz: 196.0 },
      { stringNumber: 2, note: "B3", frequencyHz: 246.94 },
      { stringNumber: 1, note: "E4", frequencyHz: 329.63 },
    ],
  },
  {
    id: "guitar-eb",
    instrument: "GUITAR",
    name: "Half-Step Down (E♭)",
    shortName: "E♭ Standard",
    strings: [
      { stringNumber: 6, note: "Eb2", frequencyHz: 77.78 },
      { stringNumber: 5, note: "Ab2", frequencyHz: 103.83 },
      { stringNumber: 4, note: "Db3", frequencyHz: 138.59 },
      { stringNumber: 3, note: "Gb3", frequencyHz: 185.0 },
      { stringNumber: 2, note: "Bb3", frequencyHz: 233.08 },
      { stringNumber: 1, note: "Eb4", frequencyHz: 311.13 },
    ],
  },
  {
    id: "guitar-dadgad",
    instrument: "GUITAR",
    name: "DADGAD",
    shortName: "DADGAD",
    strings: [
      { stringNumber: 6, note: "D2", frequencyHz: 73.42 },
      { stringNumber: 5, note: "A2", frequencyHz: 110.0 },
      { stringNumber: 4, note: "D3", frequencyHz: 146.83 },
      { stringNumber: 3, note: "G3", frequencyHz: 196.0 },
      { stringNumber: 2, note: "A3", frequencyHz: 220.0 },
      { stringNumber: 1, note: "D4", frequencyHz: 293.66 },
    ],
  },
  {
    id: "uke-standard",
    instrument: "UKULELE",
    name: "Standard High-G (Re-entrant)",
    shortName: "High-G (GCEA)",
    isReEntrant: true,
    ukuleleType: "HIGH_G",
    strings: [
      { stringNumber: 4, note: "G4", frequencyHz: 392.0 },
      { stringNumber: 3, note: "C4", frequencyHz: 261.63 },
      { stringNumber: 2, note: "E4", frequencyHz: 329.63 },
      { stringNumber: 1, note: "A4", frequencyHz: 440.0 },
    ],
  },
  {
    id: "uke-low-g",
    instrument: "UKULELE",
    name: "Low-G (Linear GCEA)",
    shortName: "Low-G (GCEA)",
    isReEntrant: false,
    ukuleleType: "LOW_G",
    strings: [
      { stringNumber: 4, note: "G3", frequencyHz: 196.0 },
      { stringNumber: 3, note: "C4", frequencyHz: 261.63 },
      { stringNumber: 2, note: "E4", frequencyHz: 329.63 },
      { stringNumber: 1, note: "A4", frequencyHz: 440.0 },
    ],
  },
  {
    id: "uke-baritone",
    instrument: "UKULELE",
    name: "Baritone (DGBE)",
    shortName: "Baritone",
    isReEntrant: false,
    ukuleleType: "BARITONE",
    strings: [
      { stringNumber: 4, note: "D3", frequencyHz: 146.83 },
      { stringNumber: 3, note: "G3", frequencyHz: 196.0 },
      { stringNumber: 2, note: "B3", frequencyHz: 246.94 },
      { stringNumber: 1, note: "E4", frequencyHz: 329.63 },
    ],
  },
];

export function getTuningById(id: string): TuningPreset | undefined {
  return TUNING_PRESETS.find((preset) => preset.id === id);
}

export function getDefaultTuningId(
  instrument: InstrumentKey,
  ukuleleType?: "HIGH_G" | "LOW_G" | "BARITONE" | null
): string {
  if (instrument === "GUITAR") return "guitar-standard";
  if (ukuleleType === "LOW_G") return "uke-low-g";
  if (ukuleleType === "BARITONE") return "uke-baritone";
  return "uke-standard";
}
