import { redirect } from "next/navigation";
import { getSessionAccount } from "@/lib/auth";
import { getCachedAllLessons, getCachedPublicSongs } from "@/lib/catalog-cache";
import { prisma } from "@/lib/prisma";
import {
  DashboardClient,
  type DashboardInstrumentView,
} from "@/components/DashboardClient";
import { getTuningById } from "@/core/tunings/presets";
import { generateDailyRoutine } from "@/core/practice/routine";
import { filterPlayableSongs } from "@/core/chordpro";

export const dynamic = "force-dynamic";

const DRILL_LABELS: Record<string, string> = {
  OMC: "One-Minute Changes",
  PERFECT_FAST: "Perfect Fast",
  CHORD_PERFECT: "Chord Perfect",
  SCALE_RUNNER: "Scale Runner",
  FRETBOARD_SPRINT: "Fretboard Sprint",
  RHYTHM_LOCK: "Rhythm Lock",
  SILENT_BARS: "Silent Bars",
  RHYTHM_PYRAMID: "Rhythm Pyramid",
  CHORD_CHROMAGRAM: "Open-Chord Mic",
};

function formatDrillEntry(drillType: string, targetKey: string, score: number) {
  const label = DRILL_LABELS[drillType] ?? drillType.replace(/_/g, " ");
  const formattedTarget =
    drillType === "CHORD_CHROMAGRAM"
      ? targetKey.split("-").join(", ")
      : drillType === "FRETBOARD_SPRINT"
        ? targetKey
            .toLowerCase()
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase())
        : targetKey.replace(/-/g, " ↔ ");

  const formattedScore =
    drillType === "CHORD_CHROMAGRAM" ||
    drillType === "RHYTHM_LOCK" ||
    drillType === "SILENT_BARS" ||
    drillType === "RHYTHM_PYRAMID"
      ? `${score}%`
      : drillType === "OMC" || drillType === "PERFECT_FAST"
        ? `${score} / min`
        : drillType === "FRETBOARD_SPRINT"
          ? `${score} hits`
          : `${score}`;

  return { label, formattedTarget, formattedScore };
}

export default async function DashboardPage() {
  const [user, allLessons, publicSongs] = await Promise.all([
    getSessionAccount(),
    getCachedAllLessons(),
    getCachedPublicSongs(),
  ]);
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const [profiles, customSongs, recentDrills, progressCounts, earScores] =
    await Promise.all([
      prisma.instrumentProfile.findMany({
        where: { userId: user.id },
        include: {
          knownChords: { select: { chordName: true } },
          skillMasteries: true,
        },
      }),
      prisma.song.findMany({
        where: {
          isPublic: false,
          createdByUserId: user.id,
        },
        select: {
          id: true,
          slug: true,
          title: true,
          artist: true,
          instrument: true,
          level: true,
          bpm: true,
          timeSignature: true,
          tuningId: true,
          capo: true,
          strummingPattern: true,
          requiredChords: true,
          isPublic: true,
        },
      }),
      prisma.drillRecord.findMany({
        where: { userId: user.id },
        orderBy: { recordedAt: "desc" },
        take: 15,
        select: {
          id: true,
          instrument: true,
          drillType: true,
          targetKey: true,
          score: true,
        },
      }),
      prisma.userLessonProgress.groupBy({
        by: ["profileId"],
        where: {
          completed: true,
          profile: { userId: user.id },
        },
        _count: { id: true },
      }),
      prisma.earTrainingScore.findMany({
        where: { userId: user.id },
        orderBy: { recordedAt: "desc" },
        take: 20,
        select: {
          instrument: true,
          correct: true,
          total: true,
        },
      }),
    ]);

  const progressCountByProfile = new Map(
    progressCounts.map((row) => [row.profileId, row._count.id])
  );
  const dailyGoalMinutes = user.settings.dailyGoalMinutes;
  const routineDuration =
    dailyGoalMinutes === 10 || dailyGoalMinutes === 20 || dailyGoalMinutes === 30
      ? dailyGoalMinutes
      : 15;

  const buildView = (
    instrument: "GUITAR" | "UKULELE"
  ): DashboardInstrumentView => {
    const profile = profiles.find((p) => p.instrument === instrument);
    const tuning = profile ? getTuningById(profile.activeTuningId) : undefined;
    const targetLevel = profile?.level ?? "BEGINNER";

    const recommendedLessons = allLessons
      .filter((l) => l.instrument === instrument && l.level === targetLevel)
      .sort(
        (a, b) => a.moduleNumber - b.moduleNumber || a.lessonOrder - b.lessonOrder
      )
      .slice(0, 3)
      .map((l) => ({
        id: l.id,
        moduleNumber: l.moduleNumber,
        estimatedMinutes: l.estimatedMinutes,
        title: l.title,
        teachesChords: l.teachesChords,
      }));

    const songs = [
      ...customSongs.filter((s) => s.instrument === instrument),
      ...publicSongs.filter((s) => s.instrument === instrument),
    ];
    const knownChordNames = profile?.knownChords.map((c) => c.chordName) ?? [];
    const { playable: playableSongs } = filterPlayableSongs(songs, knownChordNames);

    const instEarScores = earScores
      .filter((s) => s.instrument === instrument)
      .slice(0, 10);
    const earAccuracy =
      instEarScores.length > 0
        ? Math.round(
            (instEarScores.reduce((acc, s) => acc + s.correct, 0) /
              Math.max(
                1,
                instEarScores.reduce((acc, s) => acc + s.total, 0)
              )) *
              100
          )
        : null;

    const routine = generateDailyRoutine({
      instrument,
      level: targetLevel,
      knownChords: knownChordNames,
      skillMasteries: profile?.skillMasteries ?? [],
      songs,
      durationMinutes: routineDuration,
    });

    const topMasteries = [...(profile?.skillMasteries ?? [])]
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, 4)
      .map((s) => ({
        id: s.id,
        displayName: s.displayName,
        bestMetric: s.bestMetric,
        masteryScore: s.masteryScore,
      }));

    const instDrills = recentDrills
      .filter((d) => d.instrument === instrument)
      .slice(0, 3)
      .map((d) => ({
        id: d.id,
        ...formatDrillEntry(d.drillType, d.targetKey, d.score),
      }));

    return {
      instrument,
      levelLabel: targetLevel.toLowerCase(),
      tuningShortName: tuning?.shortName ?? "",
      dailyRoutine: {
        totalMinutes: routine.totalMinutes,
        focusSummary: routine.focusSummary,
        blocks: routine.blocks.map((b) => ({
          id: b.id,
          durationSeconds: b.durationSeconds,
          title: b.title,
        })),
      },
      knownChordCount: knownChordNames.length,
      completedLessonsCount: profile
        ? (progressCountByProfile.get(profile.id) ?? 0)
        : 0,
      earAccuracy,
      playableSongsCount: playableSongs.length,
      topMasteries,
      recentDrills: instDrills,
      recommendedLessons,
    };
  };

  const withinWeek1 = Date.now() - user.createdAt.getTime() <= 7 * 86_400_000;

  return (
    <DashboardClient
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument: user.settings.activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
        zenMode: Boolean(user.settings.zenMode),
      }}
      currentStreakDays={user.settings.currentStreakDays}
      dailyGoalMinutes={user.settings.dailyGoalMinutes}
      streakFreezeAvailable={user.settings.streakFreezeAvailable}
      withinWeek1={withinWeek1}
      week1GuideDismissed={user.settings.week1GuideDismissed}
      viewsByInstrument={{
        GUITAR: buildView("GUITAR"),
        UKULELE: buildView("UKULELE"),
      }}
    />
  );
}
