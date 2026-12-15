import { notFound, redirect } from "next/navigation";
import { getSessionAccount } from "@/lib/auth";
import { getCachedPublicSongById } from "@/lib/catalog-cache";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { SongPlayerClient } from "@/components/SongPlayerClient";

export default async function SongDetailPage({
  params,
}: {
  params: Promise<{ songId: string }>;
}) {
  const { songId } = await params;
  const [user, publicSong] = await Promise.all([
    getSessionAccount(),
    getCachedPublicSongById(songId),
  ]);
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const song =
    publicSong ?? (await prisma.song.findUnique({ where: { id: songId } }));
  if (!song || (!song.isPublic && song.createdByUserId !== user.id)) {
    notFound();
  }

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument: user.settings.activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
      }}
    >
      <SongPlayerClient
        song={{
          id: song.id,
          title: song.title,
          artist: song.artist,
          instrument: song.instrument,
          bpm: song.bpm,
          timeSignature: song.timeSignature,
          tuningId: song.tuningId,
          capo: song.capo,
          strummingPattern: song.strummingPattern,
          chordProContent: song.chordProContent,
        }}
      />
    </AppShell>
  );
}
