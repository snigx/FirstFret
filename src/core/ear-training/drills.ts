import type { DifficultyLevel, InstrumentKey } from "../tunings/presets";

export type EarDrillType = "CHORD_QUALITY" | "INTERVAL" | "TUNE_BY_EAR";

export interface ChordQualityChallenge {
  chordRoot: string;
  qualityId: "major" | "minor" | "7" | "maj7";
  answerLabel: "Major" | "Minor" | "Dominant 7th" | "Major 7th";
  symbol: string;
}

export interface IntervalChallenge {
  baseMidi: number;
  semitones: number;
  answerLabel: string;
  harmonic: boolean;
}

export interface TuneByEarChallenge {
  stringNote: string;
  referenceHz: number;
  detunedHz: number;
  centsOffset: number;
  answer: "Higher (Sharp)" | "Lower (Flat)";
}

export const CHORD_QUALITY_CHOICES = [
  { id: "major", label: "Major", suffix: "" },
  { id: "minor", label: "Minor", suffix: "m" },
  { id: "7", label: "Dominant 7th", suffix: "7" },
  { id: "maj7", label: "Major 7th", suffix: "maj7" },
] as const;

export const INTERVAL_SPECS = [
  { semitones: 0, label: "Unison", tier: "BEGINNER" },
  { semitones: 5, label: "Perfect 4th", tier: "BEGINNER" },
  { semitones: 7, label: "Perfect 5th", tier: "BEGINNER" },
  { semitones: 12, label: "Octave", tier: "BEGINNER" },
  { semitones: 1, label: "Minor 2nd", tier: "INTERMEDIATE" },
  { semitones: 2, label: "Major 2nd", tier: "INTERMEDIATE" },
  { semitones: 3, label: "Minor 3rd", tier: "INTERMEDIATE" },
  { semitones: 4, label: "Major 3rd", tier: "INTERMEDIATE" },
  { semitones: 6, label: "Tritone", tier: "ADVANCED" },
  { semitones: 8, label: "Minor 6th", tier: "ADVANCED" },
  { semitones: 9, label: "Major 6th", tier: "ADVANCED" },
  { semitones: 10, label: "Minor 7th", tier: "ADVANCED" },
  { semitones: 11, label: "Major 7th", tier: "ADVANCED" },
] as const;

export function getAvailableIntervalsForLevel(level: DifficultyLevel) {
  if (level === "BEGINNER") {
    return INTERVAL_SPECS.filter((i) => i.tier === "BEGINNER");
  }
  if (level === "INTERMEDIATE") {
    return INTERVAL_SPECS.filter((i) => i.tier !== "ADVANCED");
  }
  return [...INTERVAL_SPECS];
}

export function generateChordQualityChallenge(
  randomFn = Math.random
): ChordQualityChallenge {
  const roots = ["C", "D", "E", "F", "G", "A"];
  const root = roots[Math.floor(randomFn() * roots.length)];
  const choice =
    CHORD_QUALITY_CHOICES[
      Math.floor(randomFn() * CHORD_QUALITY_CHOICES.length)
    ];

  return {
    chordRoot: root,
    qualityId: choice.id,
    answerLabel: choice.label,
    symbol: `${root}${choice.suffix}`,
  };
}

export function generateIntervalChallenge(
  level: DifficultyLevel,
  instrument: InstrumentKey,
  randomFn = Math.random
): IntervalChallenge {
  const pool = getAvailableIntervalsForLevel(level);
  const picked = pool[Math.floor(randomFn() * pool.length)];
  const baseMidi = instrument === "UKULELE" ? 60 : 52; // C4 vs E3
  const harmonic = level !== "BEGINNER" && randomFn() > 0.5;
  return {
    baseMidi,
    semitones: picked.semitones,
    answerLabel: picked.label,
    harmonic,
  };
}

export function generateTuneByEarChallenge(
  strings: Array<{ note: string; frequencyHz: number }>,
  randomFn = Math.random
): TuneByEarChallenge {
  const chosen = strings[Math.floor(randomFn() * strings.length)];
  const magnitude = 15 + Math.round(randomFn() * 25); // 15..40 cents
  const sign = randomFn() >= 0.5 ? 1 : -1;
  const centsOffset = sign * magnitude;
  const detunedHz = chosen.frequencyHz * Math.pow(2, centsOffset / 1200);

  return {
    stringNote: chosen.note,
    referenceHz: chosen.frequencyHz,
    detunedHz,
    centsOffset,
    answer: centsOffset > 0 ? "Higher (Sharp)" : "Lower (Flat)",
  };
}
