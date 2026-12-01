import { PitchDetector } from "pitchy";
import {
  TUNER_MAX_FREQ_HZ,
  TUNER_MEDIAN_WINDOW,
  TUNER_MIN_FREQ_HZ,
  TUNER_RMS_THRESHOLD,
} from "./constants";

const NOTE_NAMES = [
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

export interface DetectedNote {
  note: string;
  noteName: string;
  octave: number;
  midi: number;
  targetHz: number;
  cents: number;
}

export interface PitchFrameResult {
  frequencyHz: number;
  clarity: number;
  rms: number;
  note: DetectedNote;
}

export function computeRms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Frequency-dependent sliding clarity gate (PRD Section 5.1.3.4):
 * compensates for natural MPM clarity roll-off on higher strings.
 */
export function getSlidingClarityThreshold(frequencyHz: number): number {
  if (frequencyHz < 200) return 0.9;
  if (frequencyHz <= 500) return 0.86;
  if (frequencyHz <= 800) return 0.8;
  return 0.72;
}

export function passesClarityGate(frequencyHz: number, clarity: number): boolean {
  if (!Number.isFinite(frequencyHz) || !Number.isFinite(clarity)) {
    return false;
  }
  if (frequencyHz < TUNER_MIN_FREQ_HZ || frequencyHz > TUNER_MAX_FREQ_HZ) {
    return false;
  }
  return clarity >= getSlidingClarityThreshold(frequencyHz);
}

export function centsBetween(frequencyHz: number, targetHz: number): number {
  if (frequencyHz <= 0 || targetHz <= 0) return 0;
  return 1200 * Math.log2(frequencyHz / targetHz);
}

export function frequencyToNearestNote(frequencyHz: number): DetectedNote {
  const midiFloat = 69 + 12 * Math.log2(frequencyHz / 440);
  const midi = Math.round(midiFloat);
  const targetHz = 440 * Math.pow(2, (midi - 69) / 12);
  const cents = centsBetween(frequencyHz, targetHz);
  const noteIndex = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const noteName = NOTE_NAMES[noteIndex];
  return {
    note: `${noteName}${octave}`,
    noteName,
    octave,
    midi,
    targetHz,
    cents,
  };
}

export class MedianFilter {
  private readonly values: number[] = [];
  private readonly maxSize: number;

  constructor(maxSize = TUNER_MEDIAN_WINDOW) {
    this.maxSize = maxSize;
  }

  push(value: number): number {
    this.values.push(value);
    if (this.values.length > this.maxSize) {
      this.values.shift();
    }
    const sorted = [...this.values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  reset(): void {
    this.values.length = 0;
  }
}

const detectorCache = new Map<number, PitchDetector<Float32Array>>();

export function getPitchDetector(size: number): PitchDetector<Float32Array> {
  let detector = detectorCache.get(size);
  if (!detector) {
    detector = PitchDetector.forFloat32Array(size);
    detector.clarityThreshold = 0.9;
    detector.minVolumeAbsolute = TUNER_RMS_THRESHOLD;
    detectorCache.set(size, detector);
  }
  return detector;
}

export function detectPitchFromBuffer(
  samples: Float32Array,
  sampleRate: number,
  detector?: PitchDetector<Float32Array>
): PitchFrameResult | null {
  const rms = computeRms(samples);
  if (rms < TUNER_RMS_THRESHOLD) {
    return null;
  }

  const activeDetector = detector ?? getPitchDetector(samples.length);
  activeDetector.minVolumeAbsolute = TUNER_RMS_THRESHOLD;
  const [frequencyHz, clarity] = activeDetector.findPitch(samples, sampleRate);

  if (!passesClarityGate(frequencyHz, clarity)) {
    return null;
  }

  return {
    frequencyHz,
    clarity,
    rms,
    note: frequencyToNearestNote(frequencyHz),
  };
}
