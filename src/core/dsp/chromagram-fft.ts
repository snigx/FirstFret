import FFT from "fft.js";

export const CHROMA_FFT_SIZE = 4096;
export const CHROMA_MIN_FREQ_HZ = 75;
export const CHROMA_MAX_FREQ_HZ = 1200;

let cachedFft: FFT | null = null;
let cachedHann: Float32Array | null = null;
let cachedWindowed: Float32Array | null = null;
let cachedComplexOut: number[] | null = null;
let cachedMagnitudes: Float32Array | null = null;
let cachedPeakChroma: Float64Array | null = null;
let cachedBinChroma: Float64Array | null = null;
let cachedNormPeak: Float64Array | null = null;
let cachedNormBin: Float64Array | null = null;
let cachedCombined: Float64Array | null = null;

function getFftResources(): {
  fft: FFT;
  hann: Float32Array;
  windowed: Float32Array;
  complexOut: number[];
  magnitudes: Float32Array;
  peakChroma: Float64Array;
  binChroma: Float64Array;
  normPeak: Float64Array;
  normBin: Float64Array;
  combined: Float64Array;
} {
  if (!cachedFft) {
    cachedFft = new FFT(CHROMA_FFT_SIZE);
  }
  if (!cachedHann) {
    cachedHann = new Float32Array(CHROMA_FFT_SIZE);
    for (let i = 0; i < CHROMA_FFT_SIZE; i++) {
      cachedHann[i] =
        0.5 * (1 - Math.cos((2 * Math.PI * i) / (CHROMA_FFT_SIZE - 1)));
    }
  }
  if (!cachedWindowed) {
    cachedWindowed = new Float32Array(CHROMA_FFT_SIZE);
  }
  if (!cachedComplexOut) {
    cachedComplexOut = cachedFft.createComplexArray();
  }
  if (!cachedMagnitudes) {
    cachedMagnitudes = new Float32Array(CHROMA_FFT_SIZE >> 1);
  }
  if (!cachedPeakChroma) cachedPeakChroma = new Float64Array(12);
  if (!cachedBinChroma) cachedBinChroma = new Float64Array(12);
  if (!cachedNormPeak) cachedNormPeak = new Float64Array(12);
  if (!cachedNormBin) cachedNormBin = new Float64Array(12);
  if (!cachedCombined) cachedCombined = new Float64Array(12);

  return {
    fft: cachedFft,
    hann: cachedHann,
    windowed: cachedWindowed,
    complexOut: cachedComplexOut,
    magnitudes: cachedMagnitudes,
    peakChroma: cachedPeakChroma,
    binChroma: cachedBinChroma,
    normPeak: cachedNormPeak,
    normBin: cachedNormBin,
    combined: cachedCombined,
  };
}

function l2NormalizeInto(src: Float64Array, dst: Float64Array): void {
  let sumSq = 0;
  for (let i = 0; i < 12; i++) {
    sumSq += src[i] * src[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm < 1e-9) {
    dst.fill(0);
    return;
  }
  for (let i = 0; i < 12; i++) {
    dst[i] = src[i] / norm;
  }
}

export function l2NormalizeVector(vec: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm < 1e-9) {
    return vec.map(() => 0);
  }
  return vec.map((v) => v / norm);
}

/**
 * Computes a 12-dimensional L2-normalized chromagram from a 4096-sample audio window
 * using a Hann-windowed FFT and spectral peak refinement across 75 Hz – 1200 Hz.
 */
export function computeChromagram(
  samples: Float32Array,
  sampleRate = 44100
): number[] {
  const {
    fft,
    hann,
    windowed,
    complexOut,
    magnitudes,
    peakChroma,
    binChroma,
    normPeak,
    normBin,
    combined,
  } = getFftResources();
  const len = Math.min(samples.length, CHROMA_FFT_SIZE);

  windowed.fill(0);
  for (let i = 0; i < len; i++) {
    windowed[i] = samples[i] * hann[i];
  }

  fft.realTransform(complexOut, windowed);

  const halfBins = CHROMA_FFT_SIZE >> 1;
  magnitudes.fill(0);

  const minBin = Math.max(
    1,
    Math.floor((CHROMA_MIN_FREQ_HZ * CHROMA_FFT_SIZE) / sampleRate)
  );
  const maxBin = Math.min(
    halfBins - 2,
    Math.ceil((CHROMA_MAX_FREQ_HZ * CHROMA_FFT_SIZE) / sampleRate)
  );

  for (let k = Math.max(1, minBin - 1); k <= maxBin + 1; k++) {
    const re = complexOut[2 * k];
    const im = complexOut[2 * k + 1];
    magnitudes[k] = Math.hypot(re, im);
  }

  peakChroma.fill(0);
  binChroma.fill(0);

  for (let k = minBin; k <= maxBin; k++) {
    const mag = magnitudes[k];
    if (mag <= 1e-6) continue;

    const rawFreq = (k * sampleRate) / CHROMA_FFT_SIZE;
    if (rawFreq >= CHROMA_MIN_FREQ_HZ && rawFreq <= CHROMA_MAX_FREQ_HZ) {
      const midiRaw = 69 + 12 * Math.log2(rawFreq / 440);
      const pcRaw = ((Math.round(midiRaw) % 12) + 12) % 12;
      binChroma[pcRaw] += mag;
    }

    // Quadratic peak interpolation for low-frequency E2/A2/F2 discrimination
    if (mag >= magnitudes[k - 1] && mag > magnitudes[k + 1]) {
      const alpha = magnitudes[k - 1];
      const beta = mag;
      const gamma = magnitudes[k + 1];
      const denom = alpha - 2 * beta + gamma;
      const delta = Math.abs(denom) > 1e-9 ? 0.5 * (alpha - gamma) / denom : 0;
      const clampedDelta = Math.max(-0.5, Math.min(0.5, delta));
      const freqRefined = ((k + clampedDelta) * sampleRate) / CHROMA_FFT_SIZE;

      if (freqRefined >= CHROMA_MIN_FREQ_HZ && freqRefined <= CHROMA_MAX_FREQ_HZ) {
        const midiExact = 69 + 12 * Math.log2(freqRefined / 440);
        const pc = ((Math.round(midiExact) % 12) + 12) % 12;
        const energy = beta + 0.5 * (alpha + gamma);
        peakChroma[pc] += energy;
      }
    }
  }

  l2NormalizeInto(peakChroma, normPeak);
  l2NormalizeInto(binChroma, normBin);

  let sumSq = 0;
  for (let i = 0; i < 12; i++) {
    const val = 0.85 * normPeak[i] + 0.15 * normBin[i];
    combined[i] = val;
    sumSq += val * val;
  }
  const norm = Math.sqrt(sumSq);
  const out = new Array<number>(12);
  if (norm < 1e-9) {
    out.fill(0);
    return out;
  }
  for (let i = 0; i < 12; i++) {
    out[i] = combined[i] / norm;
  }
  return out;
}
