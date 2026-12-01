import { describe, expect, it } from "vitest";
import {
  computeOmcBadge,
  computeUpdatedStreak,
  generateDailyRoutine,
} from "@/core/practice/routine";

describe("Daily Practice Routine & Streak Logic", () => {
  it("prioritizes the lowest-mastery SkillMastery chord pair in generateDailyRoutine()", () => {
    const routine = generateDailyRoutine({
      instrument: "GUITAR",
      level: "INTERMEDIATE",
      knownChords: ["G", "C", "D", "F"],
      skillMasteries: [
        { skillKey: "omc:G-C", displayName: "G ↔ C", masteryScore: 85, bestMetric: 51 },
        { skillKey: "omc:F-D", displayName: "F ↔ D", masteryScore: 28, bestMetric: 17 },
      ],
      songs: [
        {
          id: "song-1",
          slug: "test-song",
          title: "Test Song",
          artist: "FirstFret",
          instrument: "GUITAR",
          level: "BEGINNER",
          requiredChords: ["G", "C", "D"],
          bpm: 90,
        },
      ],
      durationMinutes: 15,
    });

    const omcBlock = routine.blocks.find((b) => b.type === "OMC");
    expect(omcBlock?.config.chords).toEqual(["F", "D"]);
    expect(routine.focusSummary).toContain("F ↔ D");
    expect(routine.blocks.find((b) => b.type === "SONG")?.config.songId).toBe(
      "song-1"
    );
  });

  it("handles daily streaks, 5-day shield rewards, and 1-day Streak Freeze protection", () => {
    const day1 = new Date("2026-11-01T19:00:00Z");
    const day2 = new Date("2026-11-02T19:00:00Z");
    const day4 = new Date("2026-11-04T19:00:00Z"); // skipped day 3
    const day7 = new Date("2026-11-07T19:00:00Z"); // missed 2 days -> reset

    const res2 = computeUpdatedStreak({
      currentStreakDays: 4,
      longestStreakDays: 4,
      streakFreezeAvailable: 1,
      lastPracticeDate: day1,
      nowDate: day2,
    });
    expect(res2.currentStreakDays).toBe(5);
    expect(res2.earnedFreeze).toBe(true);
    expect(res2.streakFreezeAvailable).toBe(2);

    // Miss 1 day -> consumes 1 shield and keeps streak incrementing
    const res4 = computeUpdatedStreak({
      currentStreakDays: 5,
      longestStreakDays: 5,
      streakFreezeAvailable: 1,
      lastPracticeDate: day2,
      nowDate: day4,
    });
    expect(res4.usedFreeze).toBe(true);
    expect(res4.currentStreakDays).toBe(6);
    expect(res4.streakFreezeAvailable).toBe(0);

    // Miss > 1 day -> resets streak to 1
    const res7 = computeUpdatedStreak({
      currentStreakDays: 6,
      longestStreakDays: 6,
      streakFreezeAvailable: 1,
      lastPracticeDate: day4,
      nowDate: day7,
    });
    expect(res7.currentStreakDays).toBe(1);
    expect(res7.longestStreakDays).toBe(6);
  });

  it("awards OMC Bronze (30+), Silver (50+), and Gold (60+) badges accurately", () => {
    expect(computeOmcBadge(29)).toBeNull();
    expect(computeOmcBadge(30)).toBe("Bronze");
    expect(computeOmcBadge(50)).toBe("Silver");
    expect(computeOmcBadge(62)).toBe("Gold");
  });
});
