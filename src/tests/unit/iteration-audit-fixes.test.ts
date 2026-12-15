import { describe, expect, it, vi } from "vitest";
import {
  registerAudioStopper,
  stopAllCoordinatedAudio,
  stopOtherAudio,
} from "@/audio/audio-coordinator";
import { getChordVoicings } from "@/core/chords/catalog";
import { computeChromagram } from "@/core/dsp/chromagram-fft";
import {
  getBaseMimeType,
  isAllowedJournalMimeType,
  isValidJournalStoragePath,
  sanitizeJournalPlaybackMime,
} from "@/core/journal/quota";
import { getTuningById } from "@/core/tunings/presets";
import { MAX_PASSWORD_LENGTH, validatePasswordStrength } from "@/lib/auth";
import { buildSafeDatabaseUrl } from "@/lib/prisma";
import {
  formatDrillDisplayName,
  formatMasteryDisplayName,
} from "@/core/practice/drill-labels";

describe("Audit Fixes — Journal MIME & Storage Path Hardening", () => {
  it("normalizes MIME parameters and rejects dangerous non-media MIME types", () => {
    expect(getBaseMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(isAllowedJournalMimeType("audio/webm;codecs=opus", "AUDIO")).toBe(true);
    expect(isAllowedJournalMimeType("video/mp4;codecs=avc1.42E01E", "VIDEO")).toBe(true);
    expect(isAllowedJournalMimeType("text/html", "AUDIO")).toBe(false);
    expect(isAllowedJournalMimeType("image/svg+xml", "VIDEO")).toBe(false);
    expect(isAllowedJournalMimeType("video/mp4", "AUDIO")).toBe(false);

    expect(sanitizeJournalPlaybackMime("text/html", "AUDIO")).toBe("audio/webm");
    expect(sanitizeJournalPlaybackMime("application/javascript", "VIDEO")).toBe(
      "video/webm"
    );
    expect(sanitizeJournalPlaybackMime("audio/mp4;codecs=mp4a.40.2", "AUDIO")).toBe(
      "audio/mp4"
    );
  });

  it("accepts only canonical journal/<userId>/<ts>-<uuid>.<ext> paths", () => {
    const valid =
      "journal/user_123/1734123456789-01234567-89ab-4def-8123-456789abcdef.webm";
    expect(isValidJournalStoragePath("user_123", valid)).toBe(true);
    expect(isValidJournalStoragePath("other_user", valid)).toBe(false);
    expect(
      isValidJournalStoragePath("user_123", "journal/user_123/../secret.webm")
    ).toBe(false);
    expect(
      isValidJournalStoragePath(
        "user_123",
        "journal/user_123/1734123456789-01234567-89ab-4def-8123-456789abcdef.html"
      )
    ).toBe(false);
  });
});

describe("Audit Fixes — Auth Password Bound, Chord Fallback & Tuning Validation", () => {
  it("enforces MAX_PASSWORD_LENGTH = 128 to prevent bcrypt/CPU DoS", () => {
    expect(MAX_PASSWORD_LENGTH).toBe(128);
    const exactLimit = `a1${"x".repeat(126)}`;
    const tooLong = `a1${"x".repeat(127)}`;
    expect(validatePasswordStrength(exactLimit).valid).toBe(true);
    expect(validatePasswordStrength(tooLong).valid).toBe(false);
  });

  it("does not silently coerce completely unknown chords into major triads", () => {
    const weird = getChordVoicings("Cxyz999", "GUITAR");
    expect(weird).toEqual([]);

    const halfDim = getChordVoicings("Bm7b5", "GUITAR");
    expect(halfDim.length).toBeGreaterThan(0);
  });

  it("distinguishes Guitar and Ukulele tuning presets by instrument", () => {
    expect(getTuningById("guitar-standard")?.instrument).toBe("GUITAR");
    expect(getTuningById("uke-standard")?.instrument).toBe("UKULELE");
    expect(getTuningById("nonexistent-tuning")).toBeUndefined();
  });

  it("caps PgBouncer database URLs with connection_limit=10 when absent", () => {
    expect(buildSafeDatabaseUrl(undefined)).toBeUndefined();
    expect(
      buildSafeDatabaseUrl(
        "postgresql://user:pass@host:6543/postgres?pgbouncer=true&connect_timeout=15"
      )
    ).toBe(
      "postgresql://user:pass@host:6543/postgres?pgbouncer=true&connect_timeout=15&connection_limit=10"
    );
    expect(
      buildSafeDatabaseUrl(
        "postgresql://user:pass@host:6543/postgres?pgbouncer=true&connection_limit=5"
      )
    ).toBe(
      "postgresql://user:pass@host:6543/postgres?pgbouncer=true&connection_limit=5"
    );
    expect(
      buildSafeDatabaseUrl("postgresql://user:pass@host:5432/postgres")
    ).toBe("postgresql://user:pass@host:5432/postgres");
  });
});

describe("Audit Fixes — Chromagram Buffer Reuse & Audio Coordinator", () => {
  it("returns fresh 12-bin chromagram vectors across repeated frames without aliasing", () => {
    const sr = 44100;
    const len = 4096;
    const a440 = new Float32Array(len);
    const c261 = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      a440[i] = Math.sin((2 * Math.PI * 440 * i) / sr);
      c261[i] = Math.sin((2 * Math.PI * 261.6256 * i) / sr);
    }

    const chromaA = computeChromagram(a440, sr);
    const snapshotA = [...chromaA];
    const chromaC = computeChromagram(c261, sr);

    // Must not mutate earlier returned array when internal buffers are reused
    expect(chromaA).toEqual(snapshotA);
    // Index 9 = A, Index 0 = C
    expect(chromaA[9]).toBeGreaterThan(0.7);
    expect(chromaC[0]).toBeGreaterThan(0.7);
  });

  it("stops only peer audio engines cleanly and respects unregistration", () => {
    const stopJam = vi.fn();
    const stopLooper = vi.fn();
    const stopMetro = vi.fn();

    const uJam = registerAudioStopper("jam-test", stopJam);
    const uLooper = registerAudioStopper("looper-test", stopLooper);
    const uMetro = registerAudioStopper("metro-test", stopMetro);

    stopOtherAudio("metro-test");
    expect(stopJam).toHaveBeenCalledTimes(1);
    expect(stopLooper).toHaveBeenCalledTimes(1);
    expect(stopMetro).not.toHaveBeenCalled();

    uJam();
    stopAllCoordinatedAudio();
    expect(stopJam).toHaveBeenCalledTimes(1);
    expect(stopLooper).toHaveBeenCalledTimes(2);
    expect(stopMetro).toHaveBeenCalledTimes(1);

    uLooper();
    uMetro();
  });
});

describe("Audit Fixes — Drill & Mastery Human-Readable Formatting", () => {
  it("formats FRETBOARD_SPRINT targets cleanly without exposing raw enum underscores", () => {
    expect(formatDrillDisplayName("FRETBOARD_SPRINT", "NOTE_LOCATIONS")).toBe(
      "Fretboard Sprint (Note Locations)"
    );
    expect(
      formatMasteryDisplayName(
        "fretboard_sprint:NOTE_LOCATIONS",
        "Fretboard Sprint (NOTE_LOCATIONS)"
      )
    ).toBe("Fretboard Sprint (Note Locations)");
    expect(formatMasteryDisplayName("omc:G-D", "One-Minute Changes (G ↔ D)")).toBe(
      "One-Minute Changes (G ↔ D)"
    );
  });
});
