import { describe, expect, it } from "vitest";
import {
  evaluateDiagnosticScore,
  getDiagnosticQuestions,
} from "@/core/curriculum/diagnostic";
import {
  generateChordQualityChallenge,
  generateIntervalChallenge,
  generateTuneByEarChallenge,
  getAvailableIntervalsForLevel,
} from "@/core/ear-training/drills";
import { getTuningById } from "@/core/tunings/presets";

describe("2-Minute Diagnostic Placement Quiz", () => {
  it("recommends BEGINNER, INTERMEDIATE, and ADVANCED accurately from quiz responses", () => {
    const ukeQuestions = getDiagnosticQuestions("UKULELE");
    expect(ukeQuestions).toHaveLength(5);

    const begRes = evaluateDiagnosticScore(
      {
        "q1-chords": "no",
        "q2-barre": "no",
        "q3-rhythm": "basic",
        "q4-ear": "unsure",
        "q5-solo": "no",
      },
      ukeQuestions
    );
    expect(begRes.recommendedLevel).toBe("BEGINNER");

    const intRes = evaluateDiagnosticScore(
      {
        "q1-chords": "slow",
        "q2-barre": "sometimes",
        "q3-rhythm": "island",
        "q4-ear": "minor",
        "q5-solo": "no",
      },
      ukeQuestions
    );
    expect(intRes.recommendedLevel).toBe("INTERMEDIATE");

    const advRes = evaluateDiagnosticScore(
      {
        "q1-chords": "fast",
        "q2-barre": "yes",
        "q3-rhythm": "advanced",
        "q4-ear": "minor",
        "q5-solo": "yes",
      },
      ukeQuestions
    );
    expect(advRes.recommendedLevel).toBe("ADVANCED");
  });
});

describe("Ear Training Micro-Drills", () => {
  it("restricts beginner intervals to core 4 and unlocks all 13 for advanced", () => {
    expect(getAvailableIntervalsForLevel("BEGINNER")).toHaveLength(4);
    expect(getAvailableIntervalsForLevel("ADVANCED")).toHaveLength(13);

    const intervalQ = generateIntervalChallenge("BEGINNER", "GUITAR", () => 0.5);
    expect([0, 5, 7, 12]).toContain(intervalQ.semitones);
    expect(intervalQ.harmonic).toBe(false);
  });

  it("generates Chord Quality and ±15..40c Tune-By-Ear challenges accurately", () => {
    const chordQ = generateChordQualityChallenge(() => 0.3);
    expect(["Major", "Minor", "Dominant 7th", "Major 7th"]).toContain(
      chordQ.answerLabel
    );

    const preset = getTuningById("uke-standard")!;
    const sharpQ = generateTuneByEarChallenge(preset.strings, () => 0.8);
    expect(Math.abs(sharpQ.centsOffset)).toBeGreaterThanOrEqual(15);
    expect(Math.abs(sharpQ.centsOffset)).toBeLessThanOrEqual(40);
    expect(sharpQ.answer).toBe("Higher (Sharp)");
  });
});
