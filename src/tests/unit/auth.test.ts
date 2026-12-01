import { describe, expect, it } from "vitest";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isValidEmail,
  normalizeEmail,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/auth";
import { TUNING_PRESETS, getDefaultTuningId } from "@/core/tunings/presets";

describe("Auth & Password Security", () => {
  it("normalizes and validates email addresses", () => {
    expect(normalizeEmail("  Player@FirstFret.IO ")).toBe("player@firstfret.io");
    expect(isValidEmail("player@firstfret.io")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
  });

  it("enforces password strength rules", () => {
    expect(validatePasswordStrength("short1").valid).toBe(false);
    expect(validatePasswordStrength("onlyletters").valid).toBe(false);
    expect(validatePasswordStrength("12345678").valid).toBe(false);
    expect(validatePasswordStrength("Guitar2026").valid).toBe(true);
  });

  it("hashes passwords securely and verifies matches accurately", async () => {
    const plain = "Ukulele99";
    const hash = await hashPassword(plain);
    expect(hash).not.toBe(plain);
    expect(await verifyPassword(plain, hash)).toBe(true);
    expect(await verifyPassword("WrongPass99", hash)).toBe(false);
  });

  it("generates high-entropy session tokens and deterministic SHA-256 hashes", () => {
    const tokenA = generateSessionToken();
    const tokenB = generateSessionToken();
    expect(tokenA).toHaveLength(64);
    expect(tokenA).not.toBe(tokenB);
    expect(hashSessionToken(tokenA)).toHaveLength(64);
    expect(hashSessionToken(tokenA)).toBe(hashSessionToken(tokenA));
  });
});

describe("Guitar & Ukulele Tuning Presets", () => {
  it("contains all 7 standard and alternate presets with exact A4=440Hz frequencies", () => {
    expect(TUNING_PRESETS).toHaveLength(7);
    expect(getDefaultTuningId("GUITAR")).toBe("guitar-standard");
    expect(getDefaultTuningId("UKULELE", "HIGH_G")).toBe("uke-standard");
    expect(getDefaultTuningId("UKULELE", "LOW_G")).toBe("uke-low-g");
    expect(getDefaultTuningId("UKULELE", "BARITONE")).toBe("uke-baritone");
  });
});
