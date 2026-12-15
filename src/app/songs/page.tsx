import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/auth";
import { getCachedPublicSongSummaries } from "@/lib/catalog-cache";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { SongsClient, type SongLibraryItem } from "@/components/SongsClient";

export default async function SongsPage({
  searchParams,
}: {
  searchParams: Promise<{ playableOnly?: string }>;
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
  const ukeProfile = user.instrumentProfiles.find(
    (p) => p.instrument === "UKULELE"
  );

  const customSongs = await prisma.song.findMany({
    where: { isPublic: false, createdByUserId: user.id },
    orderBy: [{ level: "asc" }, { title: "asc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      artist: true,
      instrument: true,
      ukuleleType: true,
      level: true,
      bpm: true,
      timeSignature: true,
      tuningId: true,
      capo: true,
      strummingPattern: true,
      requiredChords: true,
      isPublic: true,
    },
  });
  const allSongs = [...customSongs, ...publicSongs];

  const songsByInstrument: Record<"GUITAR" | "UKULELE", SongLibraryItem[]> = {
    GUITAR: allSongs.filter((s) => s.instrument === "GUITAR"),
    UKULELE: allSongs.filter((s) => s.instrument === "UKULELE"),
  };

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
      <SongsClient
        initialInstrument={activeInstrument}
        songsByInstrument={songsByInstrument}
        knownChordsByInstrument={{
          GUITAR: guitarProfile?.knownChords.map((c) => c.chordName) ?? [],
          UKULELE: ukeProfile?.knownChords.map((c) => c.chordName) ?? [],
        }}
        initialPlayableOnly={sp.playableOnly === "true"}
      />
    </AppShell>
  );
}
