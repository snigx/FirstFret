import FFT from "fft.js";
import { computeRms } from "./pitch";

export const ONSET_FFT_SIZE = 512;
export const ONSET_HOP_SIZE = 128;
export const ONSET_REFRACTORY_MS = 85;
export const ONSET_RMS_THRESHOLD = 0.015;

export interface OnsetDetectionResult {
  timestampMs: number;
  rms: number;
  flux: number;
  hfc: number;
  odf: number;
}

export interface OnsetDetectorOptions {
  fftSize?: number;
  hopSize?: number;
  sampleRate?: number;
  refractoryMs?: number;
  rmsThreshold?: number;
  adaptiveDelta?: number;
  minOdfFloor?: number;
}

export class OnsetDetector {
  private readonly fftSize: number;
  private readonly halfBins: number;
  private readonly fft: FFT;
  private readonly window: Float32Array;
  private readonly windowedFrame: Float32Array;
  private readonly complexOut: Float32Array;
  private readonly prevMag: Float32Array;
  private readonly history: number[] = [];
  private readonly maxHistoryFrames: number;
  private readonly refractoryMs: number;
  private readonly rmsThreshold: number;
  private readonly adaptiveDelta: number;
  private readonly minOdfFloor: number;
  private lastOnsetTimeMs = -Infinity;

  constructor(options: OnsetDetectorOptions = {}) {
    this.fftSize = options.fftSize ?? ONSET_FFT_SIZE;
    this.halfBins = this.fftSize / 2;
    this.fft = new FFT(this.fftSize);
    this.window = new Float32Array(this.fftSize);
    for (let i = 0; i < this.fftSize; i++) {
      this.window[i] =
        0.5 * (1 - Math.cos((2 * Math.PI * i) / (this.fftSize - 1)));
    }
    this.windowedFrame = new Float32Array(this.fftSize);
    this.complexOut = new Float32Array(this.fftSize * 2);
    this.prevMag = new Float32Array(this.halfBins + 1);

    const sampleRate = options.sampleRate ?? 48000;
    const hopSize = options.hopSize ?? ONSET_HOP_SIZE;
    this.maxHistoryFrames = Math.max(
      12,
      Math.round((0.2 * sampleRate) / hopSize)
    );
    this.refractoryMs = options.refractoryMs ?? ONSET_REFRACTORY_MS;
    this.rmsThreshold = options.rmsThreshold ?? ONSET_RMS_THRESHOLD;
    this.adaptiveDelta = options.adaptiveDelta ?? 1.8;
    this.minOdfFloor = options.minOdfFloor ?? 0.04;
  }

  reset(): void {
    this.prevMag.fill(0);
    this.history.length = 0;
    this.lastOnsetTimeMs = -Infinity;
  }

  processFrame(
    samples: ArrayLike<number>,
    timestampMs: number
  ): OnsetDetectionResult | null {
    const rms = computeRms(samples);
    const len = Math.min(samples.length, this.fftSize);
    this.windowedFrame.fill(0);
    for (let i = 0; i < len; i++) {
      this.windowedFrame[i] = samples[i] * this.window[i];
    }

    this.fft.realTransform(this.complexOut, this.windowedFrame);

    let flux = 0;
    let hfc = 0;
    for (let k = 1; k <= this.halfBins; k++) {
      const re = this.complexOut[2 * k];
      const im = this.complexOut[2 * k + 1];
      const mag = Math.hypot(re, im);
      const diff = mag - this.prevMag[k];
      if (diff > 0) {
        flux += diff;
      }
      hfc += k * mag;
      this.prevMag[k] = mag;
    }

    // Weighted half-wave Spectral Flux + High-Frequency Content onset curve
    const odf = (flux + 0.02 * hfc) / this.fftSize;

    // Compute adaptive threshold (mean + delta * std) over ~200ms rolling baseline
    let threshold = this.minOdfFloor;
    if (this.history.length > 0) {
      let sum = 0;
      for (const v of this.history) sum += v;
      const mean = sum / this.history.length;
      let varSum = 0;
      for (const v of this.history) {
        const d = v - mean;
        varSum += d * d;
      }
      const std = Math.sqrt(varSum / this.history.length);
      threshold = Math.max(this.minOdfFloor, mean + this.adaptiveDelta * std);
    }

    this.history.push(odf);
    if (this.history.length > this.maxHistoryFrames) {
      this.history.shift();
    }

    if (rms < this.rmsThreshold) {
      return null;
    }
    if (timestampMs - this.lastOnsetTimeMs < this.refractoryMs) {
      return null;
    }
    if (odf >= threshold) {
      this.lastOnsetTimeMs = timestampMs;
      return { timestampMs, rms, flux, hfc, odf };
    }

    return null;
  }
}

export type RhythmTimingClass = "early" | "on-time" | "late";

export function classifyRhythmOffset(diffMs: number): RhythmTimingClass {
  if (diffMs < -35) return "early";
  if (diffMs > 35) return "late";
  return "on-time";
}

export function evaluateStrumOnset(params: {
  onsetTimeMs: number;
  expectedBeatTimeMs: number;
  latencyOffsetMs?: number;
}): {
  offsetMs: number;
  classification: RhythmTimingClass;
} {
  const offsetMs = Math.round(
    params.onsetTimeMs -
      (params.expectedBeatTimeMs + (params.latencyOffsetMs ?? 0))
  );
  return {
    offsetMs,
    classification: classifyRhythmOffset(offsetMs),
  };
}

export function computeLoopbackLatencyOffsetMs(
  clickTimesMs: number[],
  detectedOnsetTimesMs: number[]
): number {
  const deltas: number[] = [];
  for (const clickMs of clickTimesMs) {
    let bestDelta: number | null = null;
    let bestAbs = Infinity;
    for (const onsetMs of detectedOnsetTimesMs) {
      const delta = onsetMs - clickMs;
      const abs = Math.abs(delta);
      if (abs <= 350 && abs < bestAbs) {
        bestAbs = abs;
        bestDelta = delta;
      }
    }
    if (bestDelta !== null) {
      deltas.push(bestDelta);
    }
  }
  if (deltas.length === 0) return 0;
  deltas.sort((a, b) => a - b);
  const mid = Math.floor(deltas.length / 2);
  const median =
    deltas.length % 2 === 1
      ? deltas[mid]
      : (deltas[mid - 1] + deltas[mid]) / 2;
  return Math.max(-200, Math.min(200, Math.round(median)));
}

export function isSilentBarIndex(
  barIndex: number,
  activeBarsCount = 2,
  silentBarsCount = 1
): boolean {
  const cycle = Math.max(1, activeBarsCount + silentBarsCount);
  const pos = ((barIndex % cycle) + cycle) % cycle;
  return pos >= activeBarsCount;
}

export function getPyramidSubdivisionForBar(
  barIndex: number
): "quarter" | "eighth" | "triplet" | "sixteenth" {
  const stages: Array<"quarter" | "eighth" | "triplet" | "sixteenth"> = [
    "quarter",
    "eighth",
    "triplet",
    "sixteenth",
  ];
  const stageIdx = Math.floor(Math.max(0, barIndex) / 2) % stages.length;
  return stages[stageIdx];
}
