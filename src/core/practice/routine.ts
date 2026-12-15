import type { DifficultyLevel, InstrumentKey } from "../tunings/presets";

export type RoutineDurationMinutes = 10 | 15 | 20 | 30;

export interface SkillMasteryInput {
  skillKey: string;
  displayName: string;
  masteryScore: number;
  bestMetric?: number | null;
}

export interface SongCandidateInput {
  id: string;
  slug: string;
  title: string;
  artist: string;
  instrument: InstrumentKey;
  level: DifficultyLevel;
  requiredChords: string[];
  bpm: number;
  isPublic?: boolean;
}

export interface DailyRoutineBlock {
  id: string;
  type: "TUNER_WARMUP" | "OMC" | "RHYTHM_TECHNIQUE" | "SONG";
  title: string;
  description: string;
  durationSeconds: number;
  config: {
    chords?: string[];
    bpm?: number;
    strummingPattern?: string;
    songId?: string;
    songTitle?: string;
    scaleRoot?: string;
    scaleId?: string;
  };
}

export interface DueSrsReviewInput {
  cardType: string;
  itemKey: string;
  displayName: string;
  dueAt?: string | Date;
}

export interface DailyRoutinePlan {
  instrument: InstrumentKey;
  level: DifficultyLevel;
  totalMinutes: RoutineDurationMinutes;
  focusSummary: string;
  dueReviewCount?: number;
  blocks: DailyRoutineBlock[];
}

export const OMC_PRESET_PAIRS: Record<InstrumentKey, string[][]> = {
  GUITAR: [
    ["Em", "A"],
    ["G", "C"],
    ["D", "A"],
    ["C", "F"],
    ["G", "D", "Em", "C"],
  ],
  UKULELE: [
    ["C", "F"],
    ["C", "Am"],
    ["F", "G7"],
    ["F", "Bb"],
    ["C", "Am", "F", "G7"],
  ],
};

const DEFAULT_OMC_PAIRS: Record<
  InstrumentKey,
  Record<DifficultyLevel, string[][]>
> = {
  GUITAR: {
    BEGINNER: [
      ["Em", "A"],
      ["G", "C"],
      ["D", "A"],
      ["D", "G"],
    ],
    INTERMEDIATE: [
      ["F", "C"],
      ["Bm", "G"],
      ["F", "D"],
    ],
    ADVANCED: [
      ["Dm7", "G7"],
      ["G7", "Cmaj7"],
    ],
  },
  UKULELE: {
    BEGINNER: [
      ["C", "Am"],
      ["C", "F"],
      ["F", "G7"],
      ["C", "G"],
    ],
    INTERMEDIATE: [
      ["F", "Bb"],
      ["Bm", "G"],
      ["Dm", "G7"],
    ],
    ADVANCED: [
      ["Cmaj7", "Am7"],
      ["Dm7", "G9"],
    ],
  },
};

export function computeRemainingTimerSeconds(
  endTimeMs: number,
  nowMs: number = Date.now()
): number {
  return Math.max(0, Math.ceil((endTimeMs - nowMs) / 1000));
}

export function computeOmcBadge(
  score: number
): "Bronze" | "Silver" | "Gold" | null {
  if (score >= 60) return "Gold";
  if (score >= 50) return "Silver";
  if (score >= 30) return "Bronze";
  return null;
}

export function computeMasteryFromDrill(
  drillType: string,
  score: number
): number {
  if (drillType === "OMC" || drillType === "PERFECT_FAST") {
    return Math.min(100, Math.max(0, Math.round((score / 60) * 100)));
  }
  if (
    drillType === "CHORD_PERFECT" ||
    drillType === "RHYTHM_LOCK" ||
    drillType === "SILENT_BARS" ||
    drillType === "CHORD_CHROMAGRAM"
  ) {
    return Math.min(100, Math.max(0, Math.round(score)));
  }
  if (drillType === "FRETBOARD_SPRINT") {
    return Math.min(100, Math.max(0, Math.round((score / 15) * 100)));
  }
  if (drillType === "SCALE_RUNNER") {
    return Math.min(100, Math.max(0, Math.round((score / 120) * 100)));
  }
  return Math.min(100, Math.max(0, score));
}

export function generateDailyRoutine(params: {
  instrument: InstrumentKey;
  level: DifficultyLevel;
  knownChords: string[];
  skillMasteries: SkillMasteryInput[];
  songs: SongCandidateInput[];
  durationMinutes?: RoutineDurationMinutes;
  dueSrsReviews?: DueSrsReviewInput[];
}): DailyRoutinePlan {
  const {
    instrument,
    level,
    knownChords,
    skillMasteries,
    songs,
    durationMinutes = 15,
    dueSrsReviews = [],
  } = params;

  const totalSec = durationMinutes * 60;
  const warmupSec = Math.round(totalSec * 0.14);
  const omcSec = Math.round(totalSec * 0.27);
  const techniqueSec = Math.round(totalSec * 0.27);
  const songSec = totalSec - warmupSec - omcSec - techniqueSec;

  // 1. Prioritize weakest OMC SkillMastery pair if available
  const omcSkills = skillMasteries
    .filter((s) => s.skillKey.startsWith("omc:"))
    .sort((a, b) => a.masteryScore - b.masteryScore);

  let targetChords = DEFAULT_OMC_PAIRS[instrument][level][0];
  let focusSummary = `Building smooth ${targetChords.join(" ↔ ")} transitions`;

  if (omcSkills.length > 0) {
    const weakest = omcSkills[0];
    const parsedChords = weakest.skillKey
      .replace(/^omc:/, "")
      .split("-")
      .filter(Boolean);
    if (parsedChords.length >= 2) {
      targetChords = parsedChords;
      focusSummary = `Targeting your lowest-mastery transition (${parsedChords.join(" ↔ ")}: ${weakest.masteryScore}%)`;
    }
  } else if (dueSrsReviews.length > 0) {
    focusSummary = `${dueSrsReviews.length} spaced-repetition review${
      dueSrsReviews.length === 1 ? "" : "s"
    } due · ${targetChords.join(" ↔ ")} focus`;
  }

  // 2. Pick best song matching known chords (preferring user's custom songs when matched/level-aligned)
  const knownSet = new Set(knownChords.map((c) => c.trim()));
  const matchingSongs = songs.filter((s) => s.instrument === instrument);
  const playableMatches = matchingSongs.filter((s) =>
    s.requiredChords.every((c) => knownSet.has(c))
  );
  const playableSong =
    playableMatches.find((s) => s.isPublic === false) ??
    playableMatches[0] ??
    matchingSongs.find((s) => s.isPublic === false && s.level === level) ??
    matchingSongs.find((s) => s.level === level) ??
    matchingSongs[0];

  const rhythmPattern =
    instrument === "GUITAR"
      ? level === "BEGINNER"
        ? "D-DU-UDU"
        : level === "INTERMEDIATE"
          ? "D-DU-UDU (16th Groove)"
          : "Walking Bass + Comping"
      : level === "BEGINNER"
        ? "D-D-U-U-D-U"
        : level === "INTERMEDIATE"
          ? "D-D-Chuck-U-D-U"
          : "Campanella Fingerpicking";

  const blocks: DailyRoutineBlock[] = [
    {
      id: "block-warmup",
      type: "TUNER_WARMUP",
      title: "Quick Tune & Spider Warmup",
      description:
        instrument === "UKULELE"
          ? "Check your nylon strings in the Tuner, then run 1-2-3-4 chromatic spider fretting."
          : "Confirm tuning, then wake up finger independence with 1-2-3-4 spider walks.",
      durationSeconds: warmupSec,
      config: { bpm: level === "BEGINNER" ? 60 : 85 },
    },
    {
      id: "block-omc",
      type: "OMC",
      title: `One-Minute Changes: ${targetChords.join(" ↔ ")}`,
      description: `Switch cleanly between ${targetChords.join(" and ")} for 60 seconds and beat your personal best.`,
      durationSeconds: omcSec,
      config: { chords: targetChords, bpm: 70 },
    },
    {
      id: "block-technique",
      type: "RHYTHM_TECHNIQUE",
      title:
        level === "ADVANCED"
          ? "Scale & Fretboard Fluency"
          : `Rhythm Lock: ${rhythmPattern}`,
      description: `Keep your strumming hand moving continuously in time (${rhythmPattern}).`,
      durationSeconds: techniqueSec,
      config: {
        strummingPattern: rhythmPattern,
        bpm: level === "BEGINNER" ? 75 : 95,
        scaleRoot: "C",
        scaleId: level === "BEGINNER" ? "major" : "minor pentatonic",
      },
    },
    {
      id: "block-song",
      type: "SONG",
      title: playableSong
        ? `Song Application: ${playableSong.title}`
        : "Play-Along Song Practice",
      description: playableSong
        ? `Apply your chords in ${playableSong.title} using 75% slow-downer or full tempo.`
        : "Put today's chord changes into real music using Play-Along mode.",
      durationSeconds: songSec,
      config: {
        songId: playableSong?.id,
        songTitle: playableSong?.title,
        bpm: playableSong?.bpm ?? 85,
      },
    },
  ];

  return {
    instrument,
    level,
    totalMinutes: durationMinutes,
    focusSummary,
    dueReviewCount: dueSrsReviews.length,
    blocks,
  };
}

function toUtcDayNumber(date: Date): number {
  return Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) /
      86_400_000
  );
}

export function computeUpdatedStreak(params: {
  currentStreakDays: number;
  longestStreakDays: number;
  streakFreezeAvailable: number;
  lastPracticeDate: Date | null;
  nowDate?: Date;
}): {
  currentStreakDays: number;
  longestStreakDays: number;
  streakFreezeAvailable: number;
  lastPracticeDate: Date;
  usedFreeze: boolean;
  earnedFreeze: boolean;
} {
  const nowDate = params.nowDate ?? new Date();
  const todayDay = toUtcDayNumber(nowDate);
  const lastDay = params.lastPracticeDate
    ? toUtcDayNumber(params.lastPracticeDate)
    : null;

  let nextStreak = params.currentStreakDays;
  let nextFreeze = params.streakFreezeAvailable;
  let usedFreeze = false;
  let earnedFreeze = false;

  if (lastDay === null) {
    nextStreak = 1;
  } else {
    const gap = todayDay - lastDay;
    if (gap <= 0) {
      nextStreak = Math.max(1, params.currentStreakDays);
    } else if (gap === 1) {
      nextStreak = params.currentStreakDays + 1;
      if (nextStreak % 5 === 0) {
        nextFreeze += 1;
        earnedFreeze = true;
      }
    } else if (gap === 2 && params.streakFreezeAvailable > 0) {
      nextFreeze = params.streakFreezeAvailable - 1;
      nextStreak = params.currentStreakDays + 1;
      usedFreeze = true;
    } else {
      nextStreak = 1;
    }
  }

  return {
    currentStreakDays: nextStreak,
    longestStreakDays: Math.max(params.longestStreakDays, nextStreak),
    streakFreezeAvailable: nextFreeze,
    lastPracticeDate: nowDate,
    usedFreeze,
    earnedFreeze,
  };
}
