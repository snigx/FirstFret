import { describe, expect, it } from "vitest";
import {
  TUNER_WINDOW_SIZE,
  TunerSessionTracker,
  centsBetween,
  checkUkuleleOctaveWarning,
  detectPitchFromBuffer,
  getPegGuidance,
  matchTuningString,
} from "@/core/dsp";
import { TUNING_PRESETS, getTuningById } from "@/core/tunings/presets";

const SAMPLE_RATE = 48000;

function makeSineBuffer(
  freqHz: number,
  amplitude = 0.4,
  length = TUNER_WINDOW_SIZE,
  sampleRate = SAMPLE_RATE
): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    buf[i] = amplitude * Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
  }
  return buf;
}

function makeHarmonicRichBuffer(
  freqHz: number,
  secondHarmonicRatio = 1.5,
  length = TUNER_WINDOW_SIZE,
  sampleRate = SAMPLE_RATE
): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const fundamental = Math.sin(2 * Math.PI * freqHz * t);
    const secondHarmonic = secondHarmonicRatio * Math.sin(2 * Math.PI * 2 * freqHz * t);
    const thirdHarmonic = 0.25 * Math.sin(2 * Math.PI * 3 * freqHz * t);
    buf[i] = 0.25 * (fundamental + secondHarmonic + thirdHarmonic);
  }
  return buf;
}

function makeDeterministicWhiteNoise(targetRms: number, length = TUNER_WINDOW_SIZE): Float32Array {
  const buf = new Float32Array(length);
  let state = 1337;
  let sumSq = 0;
  for (let i = 0; i < length; i++) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const val = (state / 0xffffffff) * 2 - 1;
    buf[i] = val;
    sumSq += val * val;
  }
  const currentRms = Math.sqrt(sumSq / length);
  const scale = targetRms / currentRms;
  for (let i = 0; i < length; i++) {
    buf[i] *= scale;
  }
  return buf;
}

describe("Tuner DSP Accuracy", () => {
  it("detects all Guitar and Ukulele open string frequencies at 0, -25, and +25 cents within ±1.5 cents", () => {
    for (const preset of TUNING_PRESETS) {
      for (const str of preset.strings) {
        for (const offsetCents of [0, -25, 25]) {
          const testFreq = str.frequencyHz * Math.pow(2, offsetCents / 1200);
          const buffer = makeSineBuffer(testFreq);
          const result = detectPitchFromBuffer(buffer, SAMPLE_RATE);

          expect(result, `${preset.id} ${str.note} at ${offsetCents}c`).not.toBeNull();
          const detectedCentsError = Math.abs(
            centsBetween(result!.frequencyHz, testFreq)
          );
          expect(
            detectedCentsError,
            `${preset.id} ${str.note} error ${detectedCentsError}c`
          ).toBeLessThanOrEqual(1.5);

          const matched = matchTuningString(result!.frequencyHz, preset);
          expect(matched.stringNumber).toBe(str.stringNumber);
        }
      }
    }
  });

  it("locks onto fundamental when 2nd harmonic amplitude is 1.5x fundamental (harmonic & octave immunity)", () => {
    const lowStrings = [73.42, 82.41, 110.0, 146.83];
    for (const f0 of lowStrings) {
      const buffer = makeHarmonicRichBuffer(f0, 1.5);
      const result = detectPitchFromBuffer(buffer, SAMPLE_RATE);
      expect(result, `Harmonic signal at ${f0} Hz`).not.toBeNull();
      const errCents = Math.abs(centsBetween(result!.frequencyHz, f0));
      expect(errCents).toBeLessThanOrEqual(1.5);
    }
  });

  it("triggers High-G vs Low-G octave warning on G3 in uke-standard and G4 in uke-low-g", () => {
    const ukeStandard = getTuningById("uke-standard")!;
    const ukeLowG = getTuningById("uke-low-g")!;

    const g3Result = detectPitchFromBuffer(makeSineBuffer(196.0), SAMPLE_RATE);
    expect(g3Result).not.toBeNull();
    const warnLowOnHigh = checkUkuleleOctaveWarning(g3Result!.frequencyHz, ukeStandard);
    expect(warnLowOnHigh?.type).toBe("low-g-on-high-g");

    const g4Result = detectPitchFromBuffer(makeSineBuffer(392.0), SAMPLE_RATE);
    expect(g4Result).not.toBeNull();
    const warnHighOnLow = checkUkuleleOctaveWarning(g4Result!.frequencyHz, ukeLowG);
    expect(warnHighOnLow?.type).toBe("high-g-on-low-g");
  });

  it("rejects silence and white noise (RMS 0.008 and 0.05) with null", () => {
    const silence = new Float32Array(TUNER_WINDOW_SIZE);
    expect(detectPitchFromBuffer(silence, SAMPLE_RATE)).toBeNull();

    const quietNoise = makeDeterministicWhiteNoise(0.008);
    expect(detectPitchFromBuffer(quietNoise, SAMPLE_RATE)).toBeNull();

    const loudNoise = makeDeterministicWhiteNoise(0.05);
    expect(detectPitchFromBuffer(loudNoise, SAMPLE_RATE)).toBeNull();
  });

  it("provides accurate peg cues, 400ms decay hold, and 600ms continuous in-tune lock", () => {
    expect(getPegGuidance(-12).direction).toBe("up");
    expect(getPegGuidance(14).direction).toBe("down");
    expect(getPegGuidance(2).direction).toBe("in-tune");

    const tracker = new TunerSessionTracker();
    const preset = getTuningById("uke-standard")!;

    // Feed continuous G4 (392 Hz) for 650 ms
    let lastSnapshot = tracker.processFrame({
      frequencyHz: 392.0,
      clarity: 0.99,
      timestampMs: 1000,
      preset,
      chromaticMode: false,
    });
    expect(lastSnapshot.tunedStrings).toEqual([]);

    lastSnapshot = tracker.processFrame({
      frequencyHz: 392.2,
      clarity: 0.99,
      timestampMs: 1650,
      preset,
      chromaticMode: false,
    });
    expect(lastSnapshot.justLockedStringNumber).toBe(4);
    expect(lastSnapshot.tunedStrings).toEqual([4]);

    // Decay hold within 400ms returns held reading; beyond 400ms clears
    const held = tracker.processFrame({
      frequencyHz: null,
      clarity: 0,
      timestampMs: 1900,
      preset,
      chromaticMode: false,
    });
    expect(held.reading?.isHeld).toBe(true);

    const cleared = tracker.processFrame({
      frequencyHz: null,
      clarity: 0,
      timestampMs: 2200,
      preset,
      chromaticMode: false,
    });
    expect(cleared.reading).toBeNull();
  });
});
