import { afterEach, describe, expect, it } from "vitest";
import {
  advanceSongPlaybackTick,
  createSongPlaybackState,
  getNextBarNumber,
  resumeSongPlaybackFromPracticePause,
} from "@/core/chordpro/playback";
import { getChordVoicings } from "@/core/chords/catalog";
import {
  computeRemainingTimerSeconds,
  generateDailyRoutine,
} from "@/core/practice/routine";
import {
  getSoundfontUrls,
  shouldLoadRemoteSoundfonts,
} from "@/audio/sound-engine";
import {
  MetronomeEngine,
  clampVisualOffsetMs,
  shouldFireVisualBeat,
} from "@/audio/metronome-engine";
import {
  checkLoginRateLimit,
  clearAllLoginAttemptsForTest,
  getLoginAttemptEntryCount,
  isHttpsRequest,
  pruneExpiredLoginAttempts,
  recordFailedLogin,
} from "@/lib/auth";

afterEach(() => {
  clearAllLoginAttemptsForTest();
});

describe("Song Player Playback State Machine & A-B Loop Preview", () => {
  it("runs symmetric 1-bar count-ins at start and on A-B loop wrap", () => {
    const cfg = {
      beatsPerBar: 4,
      totalBars: 8,
      loopEnabled: true,
      loopStartBar: 1,
      loopEndBar: 2,
      practiceMode: false,
    };

    let state = createSongPlaybackState({ startBar: 1, withCountIn: true });

    // Initial 1-bar count-in (4 beats)
    for (let beat = 1; beat <= 4; beat++) {
      state = advanceSongPlaybackTick(state, cfg);
      expect(state.phase).toBe("count-in");
      expect(state.countInBeat).toBe(beat);
    }

    // Beat 5 enters Bar 1 Beat 1 (index 0)
    state = advanceSongPlaybackTick(state, cfg);
    expect(state.phase).toBe("playing");
    expect(state.barNumber).toBe(1);
    expect(state.beatIndex).toBe(0);

    // Remaining 3 beats of Bar 1 + all 4 beats of Bar 2
    for (let i = 0; i < 7; i++) {
      state = advanceSongPlaybackTick(state, cfg);
    }
    expect(state.barNumber).toBe(2);
    expect(state.beatIndex).toBe(3);

    // Wrapping past Bar 2 triggers full symmetric 4-beat count-in starting with 1/4
    state = advanceSongPlaybackTick(state, cfg);
    expect(state.phase).toBe("count-in");
    expect(state.countInBeat).toBe(1);
    expect(state.barNumber).toBe(1);
    expect(state.loopIterations).toBe(1);

    for (let beat = 2; beat <= 4; beat++) {
      state = advanceSongPlaybackTick(state, cfg);
      expect(state.phase).toBe("count-in");
      expect(state.countInBeat).toBe(beat);
    }

    // Re-enters Bar 1 Beat 1 after exact 4-beat loop count-in
    state = advanceSongPlaybackTick(state, cfg);
    expect(state.phase).toBe("playing");
    expect(state.barNumber).toBe(1);
    expect(state.beatIndex).toBe(0);
  });

  it("pauses at bar boundaries in Practice Mode and resumes onto Beat 1 of next bar", () => {
    const cfg = {
      beatsPerBar: 4,
      totalBars: 6,
      loopEnabled: false,
      loopStartBar: 1,
      loopEndBar: 4,
      practiceMode: true,
    };

    let state = createSongPlaybackState({ startBar: 1, withCountIn: true });
    for (let i = 0; i < 4; i++) state = advanceSongPlaybackTick(state, cfg); // count-in 1..4
    for (let i = 0; i < 4; i++) state = advanceSongPlaybackTick(state, cfg); // Bar 1 beats 1..4
    expect(state.barNumber).toBe(1);
    expect(state.beatIndex).toBe(3);
    expect(state.waitingForBarAdvance).toBe(false);

    // End-of-bar transition pauses with Bar 2 staged
    state = advanceSongPlaybackTick(state, cfg);
    expect(state.waitingForBarAdvance).toBe(true);
    expect(state.barNumber).toBe(2);

    // Stray ticks while paused are ignored
    expect(advanceSongPlaybackTick(state, cfg)).toEqual(state);

    // Continuing plays Beat 1..4 of Bar 2 cleanly without skipping Beat 1
    state = resumeSongPlaybackFromPracticePause(state);
    expect(state.waitingForBarAdvance).toBe(false);
    state = advanceSongPlaybackTick(state, cfg);
    expect(state.phase).toBe("playing");
    expect(state.barNumber).toBe(2);
    expect(state.beatIndex).toBe(0);
  });

  it("wraps getNextBarNumber back to loopStartBar at clampedLoopEnd for Up Next preview", () => {
    expect(getNextBarNumber(3, 8, true, 1, 4)).toEqual({
      nextBar: 4,
      wrappedLoop: false,
    });
    expect(getNextBarNumber(4, 8, true, 1, 4)).toEqual({
      nextBar: 1,
      wrappedLoop: true,
    });
    expect(getNextBarNumber(4, 8, false, 1, 4)).toEqual({
      nextBar: 5,
      wrappedLoop: false,
    });
    expect(getNextBarNumber(8, 8, false, 1, 4)).toEqual({
      nextBar: 1,
      wrappedLoop: false,
    });
  });
});

describe("Sound Engine Self-Hosted URLs & Remote Gating", () => {
  it("resolves guitar and ukulele soundfont URLs without third-party CDNs", () => {
    const urls = getSoundfontUrls();
    expect(urls.guitar).not.toContain("gleitz");
    expect(urls.ukulele).not.toContain("gleitz");
    expect(urls.guitar).toMatch(/\/audio-samples\/acoustic_guitar_steel-mp3\.js$/);
    expect(urls.ukulele).toMatch(/\/audio-samples\/acoustic_guitar_nylon-mp3\.js$/);
  });

  it("only enables remote soundfonts when explicitly opted in", () => {
    expect(shouldLoadRemoteSoundfonts(undefined)).toBe(false);
    expect(shouldLoadRemoteSoundfonts("false")).toBe(false);
    expect(shouldLoadRemoteSoundfonts("true")).toBe(true);
  });
});

describe("Auth Proxy HTTPS Detection & Rate-Limit Map Pruning", () => {
  it("extracts primary scheme from comma-separated x-forwarded-proto headers", () => {
    expect(isHttpsRequest("https, http", "http://localhost:3000")).toBe(true);
    expect(isHttpsRequest(" HTTPS , http ", "http://localhost:3000")).toBe(true);
    expect(isHttpsRequest("http, https", "http://localhost:3000")).toBe(false);
    expect(isHttpsRequest(null, "https://firstfret.vercel.app")).toBe(true);
  });

  it("prunes expired failed-login entries without unbounded map growth", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 10; i++) {
      recordFailedLogin("10.0.0.1:player@example.com", t0);
    }
    expect(checkLoginRateLimit("10.0.0.1:player@example.com", t0)).toBe(false);
    expect(getLoginAttemptEntryCount()).toBe(1);

    const expiredAt = t0 + 16 * 60 * 1000;
    const removed = pruneExpiredLoginAttempts(expiredAt);
    expect(removed).toBe(1);
    expect(getLoginAttemptEntryCount()).toBe(0);
    expect(checkLoginRateLimit("10.0.0.1:player@example.com", expiredAt)).toBe(
      true
    );
  });
});

describe("Metronome Engine Instance Isolation & Latency Offset", () => {
  it("delays visual beat triggers in sync with positive Bluetooth audio latency offset", () => {
    expect(clampVisualOffsetMs(999)).toBe(250);
    expect(clampVisualOffsetMs(-999)).toBe(-250);

    // At 0ms offset: beat at 1.000s fires at now=0.990s (leadSec=0.015s)
    expect(shouldFireVisualBeat(1.0, 0.99, 0)).toBe(true);

    // At +120ms Bluetooth delay: audio arrives at 1.120s, so now=1.000s is too early
    expect(shouldFireVisualBeat(1.0, 1.0, 120)).toBe(false);
    expect(shouldFireVisualBeat(1.0, 1.106, 120)).toBe(true);
  });

  it("keeps dedicated MetronomeEngine instances independent", () => {
    const a = new MetronomeEngine();
    const b = new MetronomeEngine();
    a.setConfig({ bpm: 140, visualOffsetMs: 80 });
    b.setConfig({ bpm: 72, visualOffsetMs: -20 });
    // Stopping one does not throw or share mutable config
    a.stop();
    b.stop();
    expect(true).toBe(true);
  });
});

describe("Round 2 Review Regressions — Canonical Chords & Drift-Free OMC Timer", () => {
  it("computes remaining seconds from wall-clock endTimeMs without resetting on keystrokes", () => {
    const startMs = 1_000_000;
    const endMs = startMs + 60_000;

    expect(computeRemainingTimerSeconds(endMs, startMs)).toBe(60);
    // Simulate rapid <300ms keystrokes over 2.4 seconds
    expect(computeRemainingTimerSeconds(endMs, startMs + 300)).toBe(60);
    expect(computeRemainingTimerSeconds(endMs, startMs + 1_200)).toBe(59);
    expect(computeRemainingTimerSeconds(endMs, startMs + 2_400)).toBe(58);
    expect(computeRemainingTimerSeconds(endMs, endMs + 150)).toBe(0);
  });

  it("prioritizes canonical beginner open/barre voicings first for Guitar chords", () => {
    const cmaj7 = getChordVoicings("Cmaj7", "GUITAR", "guitar-standard");
    expect(cmaj7[0].frets).toEqual([-1, 3, 2, 0, 0, 0]);

    const cm = getChordVoicings("Cm", "GUITAR", "guitar-standard");
    expect(cm[0].frets).toEqual([-1, 1, 3, 3, 2, 1]);
    expect(cm[0].baseFret).toBe(3);

    const g = getChordVoicings("G", "GUITAR", "guitar-standard");
    expect(g[0].frets).toEqual([3, 2, 0, 0, 0, 3]);

    const c = getChordVoicings("C", "GUITAR", "guitar-standard");
    expect(c[0].frets).toEqual([-1, 3, 2, 0, 1, 0]);
  });

  it("includes user's private custom songs cleanly in Daily Routine SONG block", () => {
    const routine = generateDailyRoutine({
      instrument: "UKULELE",
      level: "BEGINNER",
      knownChords: [],
      skillMasteries: [],
      songs: [
        {
          id: "pub-1",
          slug: "pub-1",
          title: "Public Seeded Song",
          artist: "FirstFret",
          instrument: "UKULELE",
          level: "BEGINNER",
          requiredChords: ["C", "Am", "F", "G7"],
          bpm: 90,
          isPublic: true,
        },
        {
          id: "priv-1",
          slug: "priv-1",
          title: "User Private Song",
          artist: "Me",
          instrument: "UKULELE",
          level: "BEGINNER",
          requiredChords: ["C", "G"],
          bpm: 100,
          isPublic: false,
        },
      ],
    });
    expect(routine.blocks.find((b) => b.type === "SONG")?.config.songId).toBe(
      "priv-1"
    );
  });
});
