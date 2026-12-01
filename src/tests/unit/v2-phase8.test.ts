import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHROMA_FFT_SIZE,
  OPEN_CHORD_DRILL_CANDIDATES,
  OpenChordDetectorSession,
  averageChromagrams,
  computeChromagram,
  matchOpenChordChromagram,
} from "@/core/dsp/chromagram";
import {
  formatProgressionToChartText,
  generateCompingVoicing,
  generateWalkingBasslineForChord,
  getFretboardChordToneOverlays,
  groupProgressionIntoBars,
  parseJamChartText,
} from "@/core/jam/generator";
import { buildFretboardMatrix } from "@/core/scales/fretboard";

/**
 * Generates a realistic multi-string acoustic guitar harmonic chord buffer
 * (fundamental + decaying 2nd, 3rd, 4th harmonics per plucked string).
 */
function synthesizeAcousticChord(
  stringMidiNotes: number[],
  durationSec: number,
  sampleRate = 44100,
  transientOnlyAtStart = false
): Float32Array {
  const n = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let sample = 0;

    if (transientOnlyAtStart && t < 0.04) {
      // Simulated noisy pick-scrape burst (non-chord broadband impulse)
      sample += 0.45 * Math.sin(2 * Math.PI * 195 * t) * Math.sin(2 * Math.PI * 523 * t);
    }

    for (let s = 0; s < stringMidiNotes.length; s++) {
      const midi = stringMidiNotes[s];
      const f0 = 440 * Math.pow(2, (midi - 69) / 12);
      const decay = Math.exp(-t * 1.4);
      sample +=
        decay *
        (0.55 * Math.sin(2 * Math.PI * f0 * t + s * 0.4) +
          0.28 * Math.sin(2 * Math.PI * f0 * 2 * t + s * 0.7) +
          0.14 * Math.sin(2 * Math.PI * f0 * 3 * t + s * 1.1) +
          0.07 * Math.sin(2 * Math.PI * f0 * 4 * t));
    }

    out[i] = sample / Math.max(1, stringMidiNotes.length);
  }
  return out;
}

describe("Phase 8 — F16 Jam Track Generator", () => {
  it("parses chord charts including split bars and % repeats cleanly", () => {
    const entries = parseJamChartText("| Dm7 G7 | Cmaj7 | % | A7 |", "4/4");
    const bars = groupProgressionIntoBars(entries);

    expect(bars).toHaveLength(4);
    expect(bars[0].slots).toEqual([
      { chord: "Dm7", beats: 2, startBeatInBar: 0 },
      { chord: "G7", beats: 2, startBeatInBar: 2 },
    ]);
    expect(bars[1].slots[0].chord).toBe("Cmaj7");
    expect(bars[2].slots[0].chord).toBe("Cmaj7"); // Repeat symbol '%'
    expect(bars[3].slots[0].chord).toBe("A7");

    expect(formatProgressionToChartText(entries)).toBe(
      "Dm7 G7 | Cmaj7 | Cmaj7 | A7"
    );
  });

  it("generates voice-led shell comping voicings within C3–G4", () => {
    const dm7 = generateCompingVoicing("Dm7", 58);
    const g7 = generateCompingVoicing("G7", 58);
    const cmaj7 = generateCompingVoicing("Cmaj7", 58);

    for (const v of [dm7, g7, cmaj7]) {
      expect(v.midiNotes.length).toBeGreaterThanOrEqual(3);
      for (const midi of v.midiNotes) {
        expect(midi).toBeGreaterThanOrEqual(48); // C3
        expect(midi).toBeLessThanOrEqual(67); // G4
      }
    }
  });

  it("generates 4-beat walking basslines (root -> 3rd -> 5th -> chromatic approach) and 2-feel grooves", () => {
    const walkDm7 = generateWalkingBasslineForChord({
      chordSymbol: "Dm7",
      nextChordSymbol: "G7",
      beats: 4,
      style: "JAZZ",
    });

    expect(walkDm7).toHaveLength(4);
    expect(walkDm7.map((n) => n.role)).toEqual(["R", "3", "5", "approach"]);
    // Dm7 root D = pc 2, 3rd F = pc 5, 5th A = pc 9
    expect(walkDm7[0].midi % 12).toBe(2);
    expect(walkDm7[1].midi % 12).toBe(5);
    expect(walkDm7[2].midi % 12).toBe(9);
    // Chromatic approach to G (pc 7) is F# (pc 6) or Ab (pc 8)
    expect([6, 8]).toContain(walkDm7[3].midi % 12);
    for (const note of walkDm7) {
      expect(note.midi).toBeGreaterThanOrEqual(36);
      expect(note.midi).toBeLessThanOrEqual(55);
    }

    const twoFeelPop = generateWalkingBasslineForChord({
      chordSymbol: "G",
      nextChordSymbol: "D",
      beats: 4,
      style: "POP",
    });
    expect(twoFeelPop).toHaveLength(2);
    expect(twoFeelPop.map((n) => n.role)).toEqual(["R", "5"]);
  });

  it("highlights Root/3rd/5th/7th chord tones across Guitar and Ukulele tunings", () => {
    const guitarMatrix = buildFretboardMatrix({
      instrument: "GUITAR",
      tuningId: "guitar-standard",
      root: "A",
      scaleId: "minor pentatonic",
      fretCount: 12,
    });
    const guitarA7 = getFretboardChordToneOverlays("A7", guitarMatrix);
    expect(guitarA7.some((o) => o.label === "R" && o.stringNumber === 5 && o.fret === 0)).toBe(true);
    expect(guitarA7.some((o) => o.label === "♭7")).toBe(true);
    expect(guitarA7.some((o) => o.label === "3")).toBe(true);

    const lowGUkeMatrix = buildFretboardMatrix({
      instrument: "UKULELE",
      tuningId: "uke-low-g",
      root: "C",
      scaleId: "major",
      fretCount: 12,
    });
    const ukeCmaj7 = getFretboardChordToneOverlays("Cmaj7", lowGUkeMatrix);
    expect(ukeCmaj7.some((o) => o.label === "R" && o.stringNumber === 3 && o.fret === 0)).toBe(true);
    expect(ukeCmaj7.some((o) => o.label === "7")).toBe(true);
  });
});

describe("Phase 8 — F18 4096-pt Open-Chord Chromagram DSP", () => {
  const OPEN_GUITAR_VOICINGS: Array<{ chord: string; midis: number[] }> = [
    { chord: "C", midis: [48, 52, 55, 60, 64] }, // x32010: C3, E3, G3, C4, E4
    { chord: "G", midis: [43, 47, 50, 55, 59, 67] }, // 320003: G2, B2, D3, G3, B3, G4
    { chord: "D", midis: [50, 57, 62, 66] }, // xx0232: D3, A3, D4, F#4
    { chord: "Am", midis: [45, 52, 57, 60, 64] }, // x02210: A2, E3, A3, C4, E4
    { chord: "Em", midis: [40, 47, 52, 55, 59, 64] }, // 022000: E2, B2, E3, G3, B3, E4
  ];

  it("accurately classifies synthetic open chords C, G, D, Am, Em from 4096-sample windows", () => {
    for (const sampleRate of [44100, 48000]) {
      for (const testCase of OPEN_GUITAR_VOICINGS) {
        const audio = synthesizeAcousticChord(testCase.midis, 0.45, sampleRate);
        const startOffset = Math.floor(sampleRate * 0.12);
        const frames: number[][] = [];
        for (let f = 0; f < 4; f++) {
          const offset = startOffset + f * 1024;
          const window = audio.slice(offset, offset + CHROMA_FFT_SIZE);
          const chroma = computeChromagram(window, sampleRate);
          frames.push(chroma);
        }
        const averaged = averageChromagrams(frames);
        const norm = Math.hypot(...averaged);
        expect(norm).toBeCloseTo(1, 4);

        const match = matchOpenChordChromagram(
          averaged,
          OPEN_CHORD_DRILL_CANDIDATES
        );
        expect(match.chord).toBe(testCase.chord);
        expect(match.cosineSimilarity).toBeGreaterThan(0.75);
      }
    }
  });

  it("skips 60–100 ms post-onset transient before averaging 4 frames", () => {
    const sampleRate = 44100;
    const gAudio = synthesizeAcousticChord(
      [43, 47, 50, 55, 59, 67],
      0.5,
      sampleRate,
      true
    );

    const session = new OpenChordDetectorSession({
      onsetSkipMs: 80,
      framesToAverage: 4,
      rmsThreshold: 0.01,
    });

    let detected = null;
    // Feed 23 ms hops across 400 ms
    const hop = 1024;
    for (let pos = 0; pos + CHROMA_FFT_SIZE < gAudio.length; pos += hop) {
      const window = gAudio.subarray(pos, pos + CHROMA_FFT_SIZE);
      const timestampMs = ((pos + CHROMA_FFT_SIZE) / sampleRate) * 1000;
      const result = session.ingestAudioWindow(window, sampleRate, timestampMs);
      if (result) {
        detected = result;
        // Must NOT fire during the 80 ms pick transient window
        expect(timestampMs).toBeGreaterThan(150);
        break;
      }
    }

    expect(detected).not.toBeNull();
    expect(detected?.chord).toBe("G");
  });
});

describe("Round 4 — Dependency & Licensing Integrity", () => {
  it("declares all required V1-V2.5 MIT/Apache dependencies and Vercel scripts without copyleft libraries", () => {
    const pkgPath = path.resolve(process.cwd(), "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
    };

    const requiredDeps = [
      "@tombatossals/chords-db",
      "svguitar",
      "tonal",
      "vexflow",
      "fft.js",
      "ts-fsrs",
      "@spotify/basic-pitch",
      "@tensorflow/tfjs",
      "signalsmith-stretch",
    ];
    for (const dep of requiredDeps) {
      expect(pkg.dependencies[dep]).toBeTruthy();
    }
    expect(pkg.dependencies["ts-fsrs"]).toMatch(/^\^?5\./);
    expect(pkg.scripts.postinstall).toBe("prisma generate");
    expect(pkg.scripts["vercel-build"]).toContain("prisma migrate deploy");

    const forbidden = [
      "chordsheetjs",
      "@chordproject/parser",
      "pitchfinder",
      "essentia.js",
      "soundtouchjs",
      "soundtouch-ts",
      "rubberband",
    ];
    for (const bad of forbidden) {
      expect(pkg.dependencies[bad]).toBeUndefined();
    }
  });
});
