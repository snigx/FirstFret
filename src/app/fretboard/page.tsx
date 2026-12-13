import { getSessionWithProfiles } from "@/lib/auth";
import {
  getDefaultTuningId,
  getTuningById,
  type InstrumentKey,
} from "@/core/tunings/presets";
import { AppShell } from "@/components/AppShell";
import { GuestHeader } from "@/components/GuestHeader";
import { FretboardClient } from "@/components/FretboardClient";
import { MetronomeDock } from "@/components/MetronomeWidget";

export default async function FretboardPage({
  searchParams,
}: {
  searchParams: Promise<{ instrument?: string; tuning?: string }>;
}) {
  const user = await getSessionWithProfiles();

  if (user && user.settings) {
    const activeInstrument = user.settings.activeInstrument;
    const profile = user.instrumentProfiles.find(
      (p) => p.instrument === activeInstrument
    );
    const initialTuningId =
      profile?.activeTuningId ??
      getDefaultTuningId(activeInstrument, profile?.ukuleleType);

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
        <FretboardClient
          initialInstrument={activeInstrument}
          initialTuningId={initialTuningId}
        />
      </AppShell>
    );
  }

  const sp = await searchParams;
  const guestInstrument: InstrumentKey =
    sp.instrument?.toUpperCase() === "UKULELE" ? "UKULELE" : "GUITAR";
  const matchedTuning = sp.tuning ? getTuningById(sp.tuning) : undefined;
  const guestTuningId =
    matchedTuning && matchedTuning.instrument === guestInstrument
      ? matchedTuning.id
      : getDefaultTuningId(guestInstrument);

  return (
    <div className="min-h-screen bg-surface-950 text-slate-100 pb-20">
      <GuestHeader activePath="/fretboard" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 flex justify-end">
        <MetronomeDock />
      </div>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <FretboardClient
          initialInstrument={guestInstrument}
          initialTuningId={guestTuningId}
          hasExplicitInstrumentParam={Boolean(sp.instrument)}
          isGuest
        />
      </main>
    </div>
  );
}
