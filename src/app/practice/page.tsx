import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/auth";
import { getCachedPublicSongSummaries } from "@/lib/catalog-cache";
import { ensureInstrumentProfile } from "@/lib/instrument-profile";
import { loadAnnotatedSrsQueue } from "@/lib/srs-queue";
import { prisma } from "@/lib/prisma";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { OMC_PRESET_PAIRS, generateDailyRoutine } from "@/core/practice/routine";
import { AppShell } from "@/components/AppShell";
import { PracticeClient } from "@/components/PracticeClient";

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; chords?: string }>;
}) {
  const [user, publicSongs, sp] = await Promise.all([
    getCurrentSessionUser(),
    getCachedPublicSongSummaries(),
    searchParams,
  ]);
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const activeInstrument = user.settings.activeInstrument;
  const guitarProfile = user.instrumentProfiles.find(
    (p) => p.instrument === "GUITAR"
  );
  const ukuleleProfile = user.instrumentProfiles.find(
    (p) => p.instrument === "UKULELE"
  );
  const initialTuningsByInstrument = {
    GUITAR:
      guitarProfile?.activeTuningId ??
      getDefaultTuningId("GUITAR", guitarProfile?.ukuleleType),
    UKULELE:
      ukuleleProfile?.activeTuningId ??
      getDefaultTuningId("UKULELE", ukuleleProfile?.ukuleleType),
  };
  const activeProfile =
    activeInstrument === "GUITAR" ? guitarProfile : ukuleleProfile;

  const initialTuningId = initialTuningsByInstrument[activeInstrument];
  const initialTab =
    sp.tab === "omc" ||
    sp.tab === "chord-perfect" ||
    sp.tab === "scale-runner" ||
    sp.tab === "rhythm" ||
    sp.tab === "chord-chroma"
      ? sp.tab
      : "routine";
  const initialChords = sp.chords
    ? sp.chords.split(",").map((s) => s.trim()).filter(Boolean)
    : undefined;
  const initialOmcTargetKey = (
    initialChords && initialChords.length >= 2
      ? initialChords
      : OMC_PRESET_PAIRS[activeInstrument][0]
  ).join("-");

  const ensuredProfile = await ensureInstrumentProfile(
    user.id,
    activeInstrument,
    user.instrumentProfiles
  );

  const [customSongs, srsQueue, initialOmcRows] = await Promise.all([
    prisma.song.findMany({
      where: {
        instrument: activeInstrument,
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
        requiredChords: true,
        bpm: true,
        isPublic: true,
      },
    }),
    loadAnnotatedSrsQueue(ensuredProfile.id, activeInstrument),
    prisma.drillRecord.findMany({
      where: {
        userId: user.id,
        instrument: activeInstrument,
        drillType: "OMC",
        targetKey: initialOmcTargetKey,
      },
      orderBy: { recordedAt: "desc" },
      take: 25,
    }),
  ]);
  const songs = [
    ...customSongs,
    ...publicSongs.filter((s) => s.instrument === activeInstrument),
  ];

  const initialRoutine = generateDailyRoutine({
    instrument: activeInstrument,
    level: activeProfile?.level ?? "BEGINNER",
    knownChords: activeProfile?.knownChords.map((c) => c.chordName) ?? [],
    skillMasteries: activeProfile?.skillMasteries ?? [],
    songs,
    durationMinutes:
      user.settings.dailyGoalMinutes === 10 ||
        user.settings.dailyGoalMinutes === 20 ||
        user.settings.dailyGoalMinutes === 30
        ? user.settings.dailyGoalMinutes
        : 15,
    dueSrsReviews: srsQueue.dueCards,
  });

  const initialSrsCards = (
    srsQueue.dueCards.length > 0
      ? srsQueue.dueCards
      : srsQueue.allCards.slice(0, 4)
  ).map((c) => ({
    id: c.id,
    cardType: c.cardType as "CHORD_PAIR" | "SCALE" | "SONG" | "RHYTHM",
    itemKey: c.itemKey,
    displayName: c.displayName,
    dueAt: c.dueAt.toISOString(),
    scheduledDays: c.scheduledDays,
    reps: c.reps,
    isDue: c.isDue,
    retrievabilityPct: c.retrievabilityPct,
  }));

  const initialOmcHistory = initialOmcRows.map((r) => ({
    id: r.id,
    score: r.score,
    recordedAt: r.recordedAt.toISOString(),
  }));
  const initialOmcBest = initialOmcRows.reduce(
    (max, r) => (r.score > max ? r.score : max),
    0
  );

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
        zenMode: user.settings.zenMode,
      }}
    >
      <PracticeClient
        initialInstrument={activeInstrument}
        initialTuningId={initialTuningId}
        initialTuningsByInstrument={initialTuningsByInstrument}
        initialRoutine={initialRoutine}
        initialStreak={{
          currentStreakDays: user.settings.currentStreakDays,
          longestStreakDays: user.settings.longestStreakDays,
          streakFreezeAvailable: user.settings.streakFreezeAvailable,
        }}
        initialTab={initialTab}
        initialChords={initialChords}
        initialZenMode={user.settings.zenMode}
        initialSrsCards={initialSrsCards}
        initialSrsAvgRetention={srsQueue.averageRetrievabilityPct}
        initialOmcHistory={initialOmcHistory}
        initialOmcBest={initialOmcBest}
      />
    </AppShell>
  );
}
