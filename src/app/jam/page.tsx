import { redirect } from "next/navigation";
import { getSessionWithProfiles } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_JAM_PRESETS, type JamProgressionEntry, type JamStyle } from "@/core/jam/generator";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { AppShell } from "@/components/AppShell";
import { JamTrackClient, type JamPresetRecord } from "@/components/JamTrackClient";

export default async function JamPage() {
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
  const ukeProfile = user.instrumentProfiles.find(
    (p) => p.instrument === "UKULELE"
  );

  const dbPresets = await prisma.jamTrackPreset.findMany({
    where: {
      OR: [{ isPublic: true }, { userId: user.id }],
    },
    orderBy: [{ isPublic: "desc" }, { createdAt: "asc" }],
  });

  const presets: JamPresetRecord[] =
    dbPresets.length > 0
      ? dbPresets.map((p) => ({
          id: p.id,
          userId: p.userId,
          title: p.title,
          style: p.style as JamStyle,
          instrument: p.instrument,
          bpm: p.bpm,
          timeSignature: p.timeSignature,
          progressionJson: p.progressionJson as unknown as JamProgressionEntry[],
          isPublic: p.isPublic,
        }))
      : DEFAULT_JAM_PRESETS.map((p) => ({ ...p, userId: null }));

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
      <JamTrackClient
        initialInstrument={activeInstrument}
        initialTuningsByInstrument={{
          GUITAR:
            guitarProfile?.activeTuningId ??
            getDefaultTuningId("GUITAR", guitarProfile?.ukuleleType),
          UKULELE:
            ukeProfile?.activeTuningId ??
            getDefaultTuningId("UKULELE", ukeProfile?.ukuleleType),
        }}
        initialPresets={presets}
      />
    </AppShell>
  );
}
