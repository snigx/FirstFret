import { describe, expect, it } from "vitest";
import {
  ONSET_FFT_SIZE,
  ONSET_HOP_SIZE,
  OnsetDetector,
  classifyRhythmOffset,
  computeLoopbackLatencyOffsetMs,
  evaluateStrumOnset,
  getPyramidSubdivisionForBar,
  isSilentBarIndex,
} from "@/core/dsp/onset";
import {
  checkJournalQuota,
  JOURNAL_MAX_BYTES,
  JOURNAL_MAX_CLIPS,
  selectJournalRecorderMimeType,
} from "@/core/journal/quota";
import {
  getCardRetrievabilityPct,
  mapPerformanceToFsrsRating,
  scheduleNextSrsCard,
} from "@/core/srs/scheduler";
import {
  computeRiffRepeaterMasteryRatio,
  createRiffRepeaterState,
  recordRiffLoopPass,
} from "@/core/chordpro/riff-repeater";
import { Rating } from "ts-fsrs";

function buildPercussiveStrumBuffer(
  sampleRate: number,
  durationSec: number,
  strumTimesSec: number[]
): Float32Array {
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buf = new Float32Array(totalSamples);
  // Deterministic PRNG for broadband pick noise burst
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };

  for (const tSec of strumTimesSec) {
    const startIdx = Math.floor(tSec * sampleRate);
    // 40 ms multi-string brush transient
    const len = Math.floor(0.04 * sampleRate);
    for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
      const env = Math.exp(-i / (0.012 * sampleRate));
      const t = i / sampleRate;
      const harmonic =
        0.5 * Math.sin(2 * Math.PI * 1200 * t) +
        0.3 * Math.sin(2 * Math.PI * 2400 * t);
      buf[startIdx + i] += env * (0.45 * rand() + 0.35 * harmonic);
    }
  }
  return buf;
}

describe("Phase 7 (F12) — FFT Onset Detection, Silent Bars & Loopback Calibration", () => {
  it("detects synthetic 40ms percussive strums within ±15ms as single onsets via 85ms refractory gate", () => {
    const sampleRate = 48000;
    const expectedStrumsSec = [0.5, 1.0, 1.5, 2.0];
    const buffer = buildPercussiveStrumBuffer(sampleRate, 2.5, expectedStrumsSec);
    const detector = new OnsetDetector({
      fftSize: ONSET_FFT_SIZE,
      hopSize: ONSET_HOP_SIZE,
      sampleRate,
    });

    const detectedTimesMs: number[] = [];
    for (
      let offset = 0;
      offset + ONSET_FFT_SIZE <= buffer.length;
      offset += ONSET_HOP_SIZE
    ) {
      const slice = buffer.subarray(offset, offset + ONSET_FFT_SIZE);
      const tsMs = ((offset + ONSET_FFT_SIZE) / sampleRate) * 1000;
      const hit = detector.processFrame(slice, tsMs);
      if (hit) {
        detectedTimesMs.push(hit.timestampMs);
      }
    }

    expect(detectedTimesMs).toHaveLength(expectedStrumsSec.length);
    expectedStrumsSec.forEach((tSec, idx) => {
      const expectedMs = tSec * 1000;
      // Attack crosses first FFT window within [expectedMs, expectedMs + 15ms]
      expect(Math.abs(detectedTimesMs[idx] - expectedMs)).toBeLessThanOrEqual(15);
    });
  });

  it("produces zero false onsets on silence", () => {
    const detector = new OnsetDetector();
    const silence = new Float32Array(ONSET_FFT_SIZE);
    let hits = 0;
    for (let i = 0; i < 40; i++) {
      if (detector.processFrame(silence, i * 2.67)) hits++;
    }
    expect(hits).toBe(0);
  });

  it("classifies Early/On-Time/Late strums, calibrates 4-click loopback offset, and advances Silent Bars / Pyramids", () => {
    expect(classifyRhythmOffset(-42)).toBe("early");
    expect(classifyRhythmOffset(18)).toBe("on-time");
    expect(classifyRhythmOffset(51)).toBe("late");

    const evalRes = evaluateStrumOnset({
      onsetTimeMs: 1090,
      expectedBeatTimeMs: 1000,
      latencyOffsetMs: 80,
    });
    expect(evalRes.offsetMs).toBe(10);
    expect(evalRes.classification).toBe("on-time");

    const medianOffset = computeLoopbackLatencyOffsetMs(
      [1000, 1500, 2000, 2500],
      [1110, 1620, 2115, 2630]
    );
    expect(medianOffset).toBe(118);

    expect(isSilentBarIndex(0, 2, 1)).toBe(false);
    expect(isSilentBarIndex(1, 2, 1)).toBe(false);
    expect(isSilentBarIndex(2, 2, 1)).toBe(true);
    expect(getPyramidSubdivisionForBar(0)).toBe("quarter");
    expect(getPyramidSubdivisionForBar(2)).toBe("eighth");
    expect(getPyramidSubdivisionForBar(4)).toBe("triplet");
    expect(getPyramidSubdivisionForBar(6)).toBe("sixteenth");
  });
});

describe("Phase 7 (F13) — Practice Journal Quota & MediaRecorder MIME Fallback", () => {
  it("enforces strict 20-clip and 10 MB per-user free-tier quotas", () => {
    expect(checkJournalQuota(0, 0, 150_000).allowed).toBe(true);
    expect(checkJournalQuota(JOURNAL_MAX_CLIPS, 1_000_000, 10_000).allowed).toBe(false);
    expect(
      checkJournalQuota(5, JOURNAL_MAX_BYTES - 10_000, 20_000).allowed
    ).toBe(false);
  });

  it("negotiates Opus/WebM with Safari audio/mp4 fallback cleanly", () => {
    expect(
      selectJournalRecorderMimeType((m) => m === "audio/webm;codecs=opus", "AUDIO")
    ).toBe("audio/webm;codecs=opus");
    expect(
      selectJournalRecorderMimeType((m) => m === "audio/mp4;codecs=mp4a.40.2", "AUDIO")
    ).toBe("audio/mp4;codecs=mp4a.40.2");
  });
});

describe("Phase 7 (F14) — FSRS Spaced-Repetition Scheduler", () => {
  it("schedules longer intervals on Good/Easy and triggers lapse recovery on Again", () => {
    expect(mapPerformanceToFsrsRating({ accuracyPct: 50 })).toBe(Rating.Again);
    expect(mapPerformanceToFsrsRating({ accuracyPct: 75 })).toBe(Rating.Hard);
    expect(mapPerformanceToFsrsRating({ accuracyPct: 90 })).toBe(Rating.Good);
    expect(mapPerformanceToFsrsRating({ accuracyPct: 98 })).toBe(Rating.Easy);

    const t0 = new Date("2026-11-30T10:00:00Z");
    const r1 = scheduleNextSrsCard(null, Rating.Good, t0);
    expect(r1.reps).toBe(1);
    expect(r1.stability).toBeGreaterThan(0);

    const t1 = new Date(r1.dueAt.getTime() + 24 * 3600 * 1000);
    const r2 = scheduleNextSrsCard(r1, Rating.Easy, t1);
    expect(r2.reps).toBe(2);
    expect(r2.scheduledDays).toBeGreaterThanOrEqual(r1.scheduledDays);
    expect(getCardRetrievabilityPct(r2, t1)).toBeGreaterThanOrEqual(0);
    expect(getCardRetrievabilityPct(r2, t1)).toBeLessThanOrEqual(100);

    const lapse = scheduleNextSrsCard(r2, Rating.Again, new Date(r2.dueAt.getTime()));
    expect(lapse.lapses).toBeGreaterThanOrEqual(1);
  });
});

describe("Phase 7 (F15) — Riff Repeater Auto-Speed-Up Hysteresis", () => {
  it("steps up +5% after 2 consecutive clean passes and prevents ping-ponging on single misses", () => {
    let st = createRiffRepeaterState({
      startTempoPct: 60,
      targetTempoPct: 100,
      stepPct: 5,
      cleanPassesRequired: 2,
    });
    expect(st.currentTempoPct).toBe(60);

    // 1 clean pass holds tempo
    st = recordRiffLoopPass(st, { clean: true });
    expect(st.currentTempoPct).toBe(60);
    expect(st.cleanStreak).toBe(1);

    // 2nd consecutive clean pass bumps +5%
    st = recordRiffLoopPass(st, { clean: true });
    expect(st.currentTempoPct).toBe(65);
    expect(st.cleanStreak).toBe(0);
    expect(st.speedUps).toBe(1);

    // 1 single miss holds tempo (anti-ping-pong hysteresis)
    st = recordRiffLoopPass(st, { clean: false });
    expect(st.currentTempoPct).toBe(65);
    expect(st.errorStreak).toBe(1);

    // 2nd consecutive miss steps down -5%
    st = recordRiffLoopPass(st, { clean: false });
    expect(st.currentTempoPct).toBe(60);
    expect(st.errorStreak).toBe(0);

    // Severe miss (<60% accuracy) steps down immediately
    st = createRiffRepeaterState({ startTempoPct: 75, targetTempoPct: 100 });
    st = recordRiffLoopPass(st, { accuracyPct: 45 });
    expect(st.currentTempoPct).toBe(70);
    expect(computeRiffRepeaterMasteryRatio(st)).toBe(70);
  });
});
