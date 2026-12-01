import { Chord, Note } from "tonal";
import { computeRms } from "./pitch";
import {
  CHROMA_FFT_SIZE,
  CHROMA_MIN_FREQ_HZ,
  CHROMA_MAX_FREQ_HZ,
  computeChromagram,
  l2NormalizeVector,
} from "./chromagram-fft";

export {
  CHROMA_FFT_SIZE,
  CHROMA_MIN_FREQ_HZ,
  CHROMA_MAX_FREQ_HZ,
  computeChromagram,
  l2NormalizeVector,
};

export const CHROMA_DEFAULT_SKIP_MS = 80; // 60–100 ms pick-transient skip window
export const CHROMA_DEFAULT_FRAMES = 4; // Average 3–5 frames

export const CHROMA_PITCH_CLASSES = [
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

export const OPEN_CHORD_DRILL_CANDIDATES = [
  "C",
  "G",
  "D",
  "E",
  "A",
  "F",
  "Am",
  "Em",
  "Dm",
  "G7",
  "C7",
  "D7",
] as const;

export interface ChromagramMatch {
  chord: string;
  cosineSimilarity: number;
  confidence: number;
  secondBestChord: string | null;
  secondBestSimilarity: number;
  margin: number;
  chromagram: number[];
}

export interface ChromaFrameMessage {
  rms: number;
  chromagram: number[];
  timestampMs: number;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 1e-9 ? dot / denom : 0;
}

/**
 * Averages 3–5 consecutive normalized chromagram frames into a stable vector.
 */
export function averageChromagrams(frames: number[][]): number[] {
  if (frames.length === 0) {
    return new Array<number>(12).fill(0);
  }
  const sum = new Array<number>(12).fill(0);
  for (const frame of frames) {
    for (let i = 0; i < 12; i++) {
      sum[i] += frame[i] ?? 0;
    }
  }
  return l2NormalizeVector(sum);
}

const templateCache = new Map<string, number[]>();

/**
 * Builds an L2-normalized 12-class chord template generated via `tonal`.
 */
export function buildChordChromaTemplate(chordSymbol: string): number[] {
  const cached = templateCache.get(chordSymbol);
  if (cached) return cached;

  const chord = Chord.get(chordSymbol);
  const notes = chord.notes;
  const vec = new Array<number>(12).fill(0);

  if (notes && notes.length > 0) {
    notes.forEach((noteName, idx) => {
      const chroma = Note.chroma(noteName);
      if (typeof chroma === "number") {
        const weight = idx === 0 ? 1.25 : idx === 1 ? 1.15 : idx === 2 ? 1.05 : 0.9;
        vec[chroma] += weight;
        const fifthHarmonicPc = (chroma + 7) % 12;
        vec[fifthHarmonicPc] += weight * 0.18;
      }
    });
  }

  const normalized = l2NormalizeVector(vec);
  templateCache.set(chordSymbol, normalized);
  return normalized;
}

/**
 * Compares a chromagram against candidate chord templates using cosine similarity.
 */
export function matchOpenChordChromagram(
  chromagram: number[],
  candidates: readonly string[] = OPEN_CHORD_DRILL_CANDIDATES
): ChromagramMatch {
  const list = candidates.length > 0 ? candidates : OPEN_CHORD_DRILL_CANDIDATES;
  const scored = list
    .map((chord) => ({
      chord,
      sim: cosineSimilarity(chromagram, buildChordChromaTemplate(chord)),
    }))
    .sort((a, b) => b.sim - a.sim);

  const best = scored[0] ?? { chord: "C", sim: 0 };
  const second = scored[1] ?? null;
  const margin = second ? Math.max(0, best.sim - second.sim) : best.sim;

  return {
    chord: best.chord,
    cosineSimilarity: best.sim,
    confidence: Math.max(0, Math.min(1, best.sim * 0.75 + margin * 1.25)),
    secondBestChord: second?.chord ?? null,
    secondBestSimilarity: second?.sim ?? 0,
    margin,
    chromagram,
  };
}

/**
 * Stateful post-onset transient skip & multi-frame chromagram detector.
 */
export class OpenChordDetectorSession {
  private readonly rmsThreshold: number;
  private readonly onsetSkipMs: number;
  private readonly framesToAverage: number;
  private readonly candidates: readonly string[];

  private state: "IDLE" | "SKIPPING_TRANSIENT" | "COLLECTING" | "COOLDOWN" = "IDLE";
  private onsetTimestampMs = 0;
  private collectedFrames: number[][] = [];
  private cooldownUntilMs = 0;

  constructor(options?: {
    rmsThreshold?: number;
    onsetSkipMs?: number;
    framesToAverage?: number;
    candidates?: readonly string[];
  }) {
    this.rmsThreshold = options?.rmsThreshold ?? 0.015;
    this.onsetSkipMs = Math.max(
      60,
      Math.min(100, options?.onsetSkipMs ?? CHROMA_DEFAULT_SKIP_MS)
    );
    this.framesToAverage = Math.max(
      3,
      Math.min(5, options?.framesToAverage ?? CHROMA_DEFAULT_FRAMES)
    );
    this.candidates = options?.candidates ?? OPEN_CHORD_DRILL_CANDIDATES;
  }

  reset(): void {
    this.state = "IDLE";
    this.onsetTimestampMs = 0;
    this.collectedFrames = [];
    this.cooldownUntilMs = 0;
  }

  getState(): string {
    return this.state;
  }

  ingestFrame(frame: ChromaFrameMessage): ChromagramMatch | null {
    const { rms, chromagram, timestampMs } = frame;

    if (rms < this.rmsThreshold * 0.65 && this.state !== "IDLE") {
      this.state = "IDLE";
      this.collectedFrames = [];
      return null;
    }

    if (this.state === "COOLDOWN") {
      if (timestampMs >= this.cooldownUntilMs && rms < this.rmsThreshold) {
        this.state = "IDLE";
      }
      return null;
    }

    if (this.state === "IDLE") {
      if (rms >= this.rmsThreshold) {
        this.state = "SKIPPING_TRANSIENT";
        this.onsetTimestampMs = timestampMs;
        this.collectedFrames = [];
      }
      return null;
    }

    if (this.state === "SKIPPING_TRANSIENT") {
      if (timestampMs - this.onsetTimestampMs >= this.onsetSkipMs) {
        this.state = "COLLECTING";
        this.collectedFrames.push(chromagram);
      }
      return null;
    }

    if (this.state === "COLLECTING") {
      this.collectedFrames.push(chromagram);
      if (this.collectedFrames.length >= this.framesToAverage) {
        const avg = averageChromagrams(this.collectedFrames);
        const match = matchOpenChordChromagram(avg, this.candidates);
        this.state = "COOLDOWN";
        this.cooldownUntilMs = timestampMs + 450;
        this.collectedFrames = [];
        return match;
      }
    }

    return null;
  }

  ingestAudioWindow(
    samples: Float32Array,
    sampleRate: number,
    timestampMs: number
  ): ChromagramMatch | null {
    const rms = computeRms(samples);
    if (rms < this.rmsThreshold * 0.65) {
      return this.ingestFrame({
        rms,
        chromagram: new Array(12).fill(0),
        timestampMs,
      });
    }
    const chromagram = computeChromagram(samples, sampleRate);
    return this.ingestFrame({ rms, chromagram, timestampMs });
  }
}
