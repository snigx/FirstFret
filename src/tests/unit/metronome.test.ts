import { describe, expect, it } from "vitest";
import { OfflineAudioContext } from "web-audio-engine";
import {
  clampBpm,
  computeBeatTimesSec,
  computeStepSchedule,
  computeTapTempoBpm,
  scheduleGrooveSound,
} from "@/core/metronome";

function findBeatPeakTimesMs(
  samples: Float32Array,
  sampleRate: number,
  expectedIntervalSec: number,
  beatCount: number
): number[] {
  const peakTimesMs: number[] = [];
  for (let b = 0; b < beatCount; b++) {
    const centerSample = Math.round(b * expectedIntervalSec * sampleRate);
    const windowStart = Math.max(0, centerSample - Math.round(0.03 * sampleRate));
    const windowEnd = Math.min(
      samples.length - 1,
      centerSample + Math.round(0.08 * sampleRate)
    );

    let onsetIdx = windowStart;
    for (let i = windowStart; i <= windowEnd; i++) {
      if (Math.abs(samples[i]) > 0.1) {
        onsetIdx = i;
        break;
      }
    }
    peakTimesMs.push((onsetIdx / sampleRate) * 1000);
  }
  return peakTimesMs;
}

describe("Metronome Timing & Grooves", () => {
  it.each([
    { bpm: 60, expectedIntervalMs: 1000 },
    { bpm: 120, expectedIntervalMs: 500 },
    { bpm: 180, expectedIntervalMs: 333.333 },
  ])(
    "renders 8 beats at $bpm BPM via OfflineAudioContext within ±1.5 ms jitter",
    async ({ bpm, expectedIntervalMs }) => {
      const sampleRate = 44100;
      const beatCount = 8;
      const beatIntervalSec = 60 / bpm;
      const durationSec = beatCount * beatIntervalSec + 0.25;
      const totalSamples = Math.ceil(durationSec * sampleRate);

      const offlineCtx = new OfflineAudioContext(1, totalSamples, sampleRate);
      const beatTimes = computeBeatTimesSec({ bpm, count: beatCount, startTimeSec: 0 });

      beatTimes.forEach((timeSec, idx) => {
        scheduleGrooveSound(
          offlineCtx as unknown as BaseAudioContext,
          offlineCtx.destination as unknown as AudioNode,
          timeSec,
          idx % 4 === 0 ? "accent" : "click"
        );
      });

      const rendered = await offlineCtx.startRendering();
      const channelData = rendered.getChannelData(0);
      const detectedMs = findBeatPeakTimesMs(
        channelData,
        sampleRate,
        beatIntervalSec,
        beatCount
      );

      for (let i = 1; i < detectedMs.length; i++) {
        const intervalMs = detectedMs[i] - detectedMs[i - 1];
        expect(Math.abs(intervalMs - expectedIntervalMs)).toBeLessThanOrEqual(1.5);
      }
    }
  );

  it("computes Tap Tempo accurately and clamps BPM bounds", () => {
    expect(clampBpm(20)).toBe(40);
    expect(clampBpm(260)).toBe(220);
    expect(computeTapTempoBpm([1000, 1500, 2000, 2500])).toBe(120);
    expect(computeTapTempoBpm([1000, 1600, 2200, 2800])).toBe(100);
    expect(computeTapTempoBpm([1000])).toBeNull();
  });

  it("generates step schedules for 4/4, 3/4, 6/8, and Island/Blues grooves", () => {
    const islandSteps = computeStepSchedule({
      bpm: 100,
      timeSignature: "4/4",
      subdivision: "eighth",
      groove: "island",
      bars: 1,
    });
    expect(islandSteps).toHaveLength(8);
    expect(islandSteps[0].sounds).toContain("kick");

    const bluesSteps = computeStepSchedule({
      bpm: 90,
      timeSignature: "4/4",
      subdivision: "triplet",
      groove: "blues",
      bars: 1,
    });
    expect(bluesSteps).toHaveLength(12);
    expect(bluesSteps[2].sounds).toContain("hihat");

    const waltzSteps = computeStepSchedule({
      bpm: 110,
      timeSignature: "3/4",
      subdivision: "quarter",
      groove: "folk",
      bars: 1,
    });
    expect(waltzSteps).toHaveLength(3);
  });
});
