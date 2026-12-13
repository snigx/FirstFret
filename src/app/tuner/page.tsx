import { getSessionWithProfiles } from "@/lib/auth";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { AppShell } from "@/components/AppShell";
import { GuestHeader } from "@/components/GuestHeader";
import { TunerClient } from "@/components/TunerClient";
import { MetronomeDock } from "@/components/MetronomeWidget";

export default async function TunerPage() {
  const user = await getSessionWithProfiles();

  if (user && user.settings) {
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
    const initialTuningId = initialTuningsByInstrument[activeInstrument];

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
        <TunerClient
          initialInstrument={activeInstrument}
          initialTuningId={initialTuningId}
          initialTuningsByInstrument={initialTuningsByInstrument}
        />
      </AppShell>
    );
  }

  // Guest Mode — frictionless tuner access without login (PRD Section 4.1)
  return (
    <div className="min-h-screen bg-surface-950 text-slate-100 pb-20">
      <GuestHeader activePath="/tuner" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 flex justify-end">
        <MetronomeDock />
      </div>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <TunerClient
          initialInstrument="GUITAR"
          initialTuningId="guitar-standard"
          isGuest
        />
      </main>
    </div>
  );
}
