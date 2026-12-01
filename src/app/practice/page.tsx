import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/auth";
import { getCachedPublicSongs } from "@/lib/catalog-cache";
import { prisma } from "@/lib/prisma";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { generateDailyRoutine } from "@/core/practice/routine";
import { AppShell } from "@/components/AppShell";
import { PracticeClient } from "@/components/PracticeClient";

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; chords?: string }>;
}) {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const sp = await searchParams;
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

  const [publicSongs, customSongs] = await Promise.all([
    getCachedPublicSongs(),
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
  });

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
      />
    </AppShell>
  );
}
