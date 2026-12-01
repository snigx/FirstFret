import type { StringSpec, TuningPreset } from "../tunings/presets";
import {
  TUNER_DECAY_HOLD_MS,
  TUNER_IN_TUNE_CENTS,
  TUNER_LOCK_DURATION_MS,
  TUNER_MEDIAN_WINDOW,
} from "./constants";
import { centsBetween, frequencyToNearestNote, MedianFilter } from "./pitch";

export interface PegGuidance {
  direction: "up" | "down" | "in-tune";
  label: string;
}

export interface OctaveWarning {
  type: "low-g-on-high-g" | "high-g-on-low-g";
  message: string;
}

export interface MatchedTunerReading {
  frequencyHz: number;
  cents: number;
  targetNote: string;
  targetHz: number;
  matchedString: StringSpec | null;
  guidance: PegGuidance;
  octaveWarning: OctaveWarning | null;
  clarity: number;
  isHeld: boolean;
}

export interface TunerSessionSnapshot {
  reading: MatchedTunerReading | null;
  tunedStrings: number[];
  justLockedStringNumber: number | null;
  inTuneProgressPct: number;
}

export function getPegGuidance(cents: number): PegGuidance {
  if (cents < -TUNER_IN_TUNE_CENTS) {
    return { direction: "up", label: "Too Low — Tune Up (Tighten)" };
  }
  if (cents > TUNER_IN_TUNE_CENTS) {
    return { direction: "down", label: "Too High — Tune Down (Loosen)" };
  }
  return { direction: "in-tune", label: "In Tune!" };
}

/**
 * Protects ukulele players from snapping a High-G/Low-G 4th string
 * by detecting an octave mismatch on G3 (196 Hz) vs G4 (392 Hz).
 */
export function checkUkuleleOctaveWarning(
  frequencyHz: number,
  preset: TuningPreset
): OctaveWarning | null {
  if (preset.id === "uke-standard") {
    const centsFromG3 = Math.abs(centsBetween(frequencyHz, 196.0));
    if (centsFromG3 <= 100) {
      return {
        type: "low-g-on-high-g",
        message:
          "Detected Low-G (G3). If you have a standard High-G ukulele, tighten carefully to G4 — or switch preset to Low-G.",
      };
    }
  } else if (preset.id === "uke-low-g") {
    const centsFromG4 = Math.abs(centsBetween(frequencyHz, 392.0));
    if (centsFromG4 <= 100) {
      return {
        type: "high-g-on-low-g",
        message:
          "Detected High-G (G4). If you have a Low-G string installed, do not over-tighten — switch preset to Standard High-G.",
      };
    }
  }
  return null;
}

export function matchTuningString(
  frequencyHz: number,
  preset: TuningPreset,
  lockedStringNumber?: number | null
): StringSpec {
  if (lockedStringNumber != null) {
    const found = preset.strings.find((s) => s.stringNumber === lockedStringNumber);
    if (found) return found;
  }

  let best = preset.strings[0];
  let bestAbsCents = Infinity;
  for (const s of preset.strings) {
    const absCents = Math.abs(centsBetween(frequencyHz, s.frequencyHz));
    if (absCents < bestAbsCents) {
      bestAbsCents = absCents;
      best = s;
    }
  }
  return best;
}

export class TunerSessionTracker {
  private readonly medianFilter = new MedianFilter(TUNER_MEDIAN_WINDOW);
  private lastValidReading: MatchedTunerReading | null = null;
  private lastValidTimestampMs = 0;
  private inTuneSinceMs: number | null = null;
  private inTuneStringNumber: number | null = null;
  private readonly tunedStrings = new Set<number>();

  reset(): void {
    this.medianFilter.reset();
    this.lastValidReading = null;
    this.lastValidTimestampMs = 0;
    this.inTuneSinceMs = null;
    this.inTuneStringNumber = null;
    this.tunedStrings.clear();
  }

  processFrame(params: {
    frequencyHz: number | null;
    clarity: number;
    timestampMs: number;
    preset: TuningPreset;
    chromaticMode: boolean;
    lockedStringNumber?: number | null;
  }): TunerSessionSnapshot {
    const {
      frequencyHz,
      clarity,
      timestampMs,
      preset,
      chromaticMode,
      lockedStringNumber,
    } = params;

    if (frequencyHz == null) {
      this.inTuneSinceMs = null;
      this.inTuneStringNumber = null;

      if (
        this.lastValidReading &&
        timestampMs - this.lastValidTimestampMs <= TUNER_DECAY_HOLD_MS
      ) {
        return {
          reading: { ...this.lastValidReading, isHeld: true },
          tunedStrings: Array.from(this.tunedStrings),
          justLockedStringNumber: null,
          inTuneProgressPct: 0,
        };
      }

      this.medianFilter.reset();
      this.lastValidReading = null;
      return {
        reading: null,
        tunedStrings: Array.from(this.tunedStrings),
        justLockedStringNumber: null,
        inTuneProgressPct: 0,
      };
    }

    const smoothedHz = this.medianFilter.push(frequencyHz);
    const octaveWarning = checkUkuleleOctaveWarning(smoothedHz, preset);

    let matchedString: StringSpec | null = null;
    let targetNote: string;
    let targetHz: number;
    let cents: number;

    if (chromaticMode) {
      const detected = frequencyToNearestNote(smoothedHz);
      targetNote = detected.note;
      targetHz = detected.targetHz;
      cents = detected.cents;
    } else {
      matchedString = matchTuningString(smoothedHz, preset, lockedStringNumber);
      targetNote = matchedString.note;
      targetHz = matchedString.frequencyHz;
      cents = centsBetween(smoothedHz, targetHz);
    }

    const guidance = getPegGuidance(cents);
    const reading: MatchedTunerReading = {
      frequencyHz: smoothedHz,
      cents,
      targetNote,
      targetHz,
      matchedString,
      guidance,
      octaveWarning,
      clarity,
      isHeld: false,
    };

    this.lastValidReading = reading;
    this.lastValidTimestampMs = timestampMs;

    let justLockedStringNumber: number | null = null;
    let inTuneProgressPct = 0;

    if (matchedString && Math.abs(cents) <= TUNER_IN_TUNE_CENTS) {
      if (this.inTuneStringNumber !== matchedString.stringNumber) {
        this.inTuneStringNumber = matchedString.stringNumber;
        this.inTuneSinceMs = timestampMs;
      }
      const elapsed =
        this.inTuneSinceMs != null ? timestampMs - this.inTuneSinceMs : 0;
      inTuneProgressPct = Math.min(
        100,
        Math.round((elapsed / TUNER_LOCK_DURATION_MS) * 100)
      );
      if (
        elapsed >= TUNER_LOCK_DURATION_MS &&
        !this.tunedStrings.has(matchedString.stringNumber)
      ) {
        this.tunedStrings.add(matchedString.stringNumber);
        justLockedStringNumber = matchedString.stringNumber;
      }
    } else {
      this.inTuneSinceMs = null;
      this.inTuneStringNumber = null;
    }

    return {
      reading,
      tunedStrings: Array.from(this.tunedStrings),
      justLockedStringNumber,
      inTuneProgressPct,
    };
  }
}
