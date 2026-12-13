import { getCurrentSessionUser } from "@/lib/auth";
import { getDefaultTuningId, getTuningById, type InstrumentKey } from "@/core/tunings/presets";
import { AppShell } from "@/components/AppShell";
import { GuestHeader } from "@/components/GuestHeader";
import { ChordsClient } from "@/components/ChordsClient";
import { MetronomeDock } from "@/components/MetronomeWidget";

export default async function ChordsPage({
  searchParams,
}: {
  searchParams: Promise<{ instrument?: string; tuning?: string }>;
}) {
  const user = await getCurrentSessionUser();

  if (user && user.settings) {
    const activeInstrument = user.settings.activeInstrument;
    const guitarProfile = user.instrumentProfiles.find(
      (p) => p.instrument === "GUITAR"
    );
    const ukeProfile = user.instrumentProfiles.find(
      (p) => p.instrument === "UKULELE"
    );
    const activeProfile =
      activeInstrument === "GUITAR" ? guitarProfile : ukeProfile;

    const initialTuningId =
      activeProfile?.activeTuningId ??
      getDefaultTuningId(activeInstrument, activeProfile?.ukuleleType);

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
        <ChordsClient
          initialInstrument={activeInstrument}
          initialTuningId={initialTuningId}
          initialKnownChords={{
            GUITAR: guitarProfile?.knownChords.map((c) => c.chordName) ?? [],
            UKULELE: ukeProfile?.knownChords.map((c) => c.chordName) ?? [],
          }}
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
      <GuestHeader activePath="/chords" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 flex justify-end">
        <MetronomeDock />
      </div>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-4">
        <ChordsClient
          initialInstrument={guestInstrument}
          initialTuningId={guestTuningId}
          initialKnownChords={{ GUITAR: [], UKULELE: [] }}
          hasExplicitInstrumentParam={Boolean(sp.instrument)}
          isGuest
        />
      </main>
    </div>
  );
}
