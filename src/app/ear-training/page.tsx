import { redirect } from "next/navigation";
import { getSessionWithProfiles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { AppShell } from "@/components/AppShell";
import { EarTrainingClient } from "@/components/EarTrainingClient";

export default async function EarTrainingPage() {
  const user = await getSessionWithProfiles();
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
  const activeProfile =
    (activeInstrument === "GUITAR" ? guitarProfile : ukuleleProfile) ??
    user.instrumentProfiles[0];

  const initialTuningsByInstrument = {
    GUITAR:
      guitarProfile?.activeTuningId ??
      getDefaultTuningId("GUITAR", guitarProfile?.ukuleleType),
    UKULELE:
      ukuleleProfile?.activeTuningId ??
      getDefaultTuningId("UKULELE", ukuleleProfile?.ukuleleType),
  };
  const initialLevelsByInstrument = {
    GUITAR: guitarProfile?.level ?? ("BEGINNER" as const),
    UKULELE: ukuleleProfile?.level ?? ("BEGINNER" as const),
  };
  const tuningId = initialTuningsByInstrument[activeInstrument];

  const scores = await prisma.earTrainingScore.findMany({
    where: { userId: user.id },
    orderBy: { recordedAt: "desc" },
    take: 24,
  });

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
      }}
    >
      <EarTrainingClient
        initialInstrument={activeInstrument}
        initialLevel={activeProfile?.level ?? "BEGINNER"}
        initialTuningId={tuningId}
        initialTuningsByInstrument={initialTuningsByInstrument}
        initialLevelsByInstrument={initialLevelsByInstrument}
        initialScores={scores.map((s) => ({
          id: s.id,
          instrument: s.instrument,
          drillType: s.drillType,
          correct: s.correct,
          total: s.total,
          recordedAt: s.recordedAt.toISOString(),
        }))}
      />
    </AppShell>
  );
}
