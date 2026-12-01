import { Note } from "tonal";
import type { FretCell, FretboardMatrix } from "./fretboard";

export type FretboardSprintCategory =
  | "NOTE_LOCATIONS"
  | "INTERVALS"
  | "TRIAD_TONES";

export interface FretboardSprintQuestion {
  id: string;
  category: FretboardSprintCategory;
  prompt: string;
  targetNoteName: string; // Canonical pitch class e.g. "F#", "Eb", "C"
  targetChroma: number;   // 0..11
  helperText: string;
}

const SPRINT_NOTES = [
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

const INTERVAL_SPECS = [
  { label: "Major 3rd", semitones: 4 },
  { label: "Minor 3rd", semitones: 3 },
  { label: "Perfect 4th", semitones: 5 },
  { label: "Perfect 5th", semitones: 7 },
  { label: "Minor 7th", semitones: 10 },
  { label: "Major 7th", semitones: 11 },
];

const TRIAD_SPECS = [
  { label: "Major 3rd", quality: "Major", semitones: 4 },
  { label: "Minor 3rd", quality: "Minor", semitones: 3 },
  { label: "5th", quality: "Major/Minor", semitones: 7 },
];

export function noteToChroma(noteName: string): number {
  const cleaned = noteName.trim().replace("♭", "b").replace("♯", "#");
  const chroma = Note.chroma(cleaned);
  return typeof chroma === "number" ? chroma : 0;
}

export function generateSprintQuestions(params: {
  category: FretboardSprintCategory;
  count?: number;
  stringCount?: number;
  seedOffset?: number;
}): FretboardSprintQuestion[] {
  const {
    category,
    count = 10,
    stringCount = 6,
    seedOffset = 0,
  } = params;
  const questions: FretboardSprintQuestion[] = [];

  for (let i = 0; i < count; i++) {
    const idx = (i * 5 + seedOffset) % SPRINT_NOTES.length;
    const baseNote = SPRINT_NOTES[idx];
    const baseChroma = noteToChroma(baseNote);

    if (category === "NOTE_LOCATIONS") {
      questions.push({
        id: `sprint-note-${i}`,
        category,
        prompt: `Tap any ${baseNote} note on strings 1–${stringCount} (frets 0–12)`,
        targetNoteName: baseNote,
        targetChroma: baseChroma,
        helperText: `Find ${baseNote} anywhere up to fret 12`,
      });
    } else if (category === "INTERVALS") {
      const iv = INTERVAL_SPECS[(i + seedOffset) % INTERVAL_SPECS.length];
      const targetChroma = (baseChroma + iv.semitones) % 12;
      const targetNoteName = SPRINT_NOTES[targetChroma];
      questions.push({
        id: `sprint-iv-${i}`,
        category,
        prompt: `Tap the ${iv.label} above ${baseNote}`,
        targetNoteName,
        targetChroma,
        helperText: `${iv.label} (+${iv.semitones} semitones) from ${baseNote}`,
      });
    } else {
      const triad = TRIAD_SPECS[(i + seedOffset) % TRIAD_SPECS.length];
      const targetChroma = (baseChroma + triad.semitones) % 12;
      const targetNoteName = SPRINT_NOTES[targetChroma];
      questions.push({
        id: `sprint-triad-${i}`,
        category,
        prompt: `Tap the ${triad.label} of ${baseNote} ${triad.quality}`,
        targetNoteName,
        targetChroma,
        helperText: `Chord tone (${targetNoteName}) inside ${baseNote} ${triad.quality}`,
      });
    }
  }

  return questions;
}

export function isSprintCellMatch(
  cell: Pick<FretCell, "noteName" | "fret">,
  question: Pick<FretboardSprintQuestion, "targetChroma">,
  maxFret = 12
): boolean {
  if (cell.fret > maxFret) return false;
  return noteToChroma(cell.noteName) === question.targetChroma;
}

export function findMatchingSprintCells(
  matrix: FretboardMatrix,
  question: Pick<FretboardSprintQuestion, "targetChroma">,
  maxFret = 12
): FretCell[] {
  const hits: FretCell[] = [];
  for (const str of matrix.strings) {
    for (const cell of str.cells) {
      if (isSprintCellMatch(cell, question, maxFret)) {
        hits.push(cell);
      }
    }
  }
  return hits;
}

export function isSprintPitchMatch(
  detectedNoteWithOctave: string,
  question: Pick<FretboardSprintQuestion, "targetChroma">
): boolean {
  const noteName = detectedNoteWithOctave.replace(/[0-9]/g, "");
  return noteToChroma(noteName) === question.targetChroma;
}
