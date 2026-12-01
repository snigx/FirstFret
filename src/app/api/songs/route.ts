import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { filterPlayableSongs } from "@/core/chordpro";

export async function GET(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const instParam = request.nextUrl.searchParams.get("instrument")?.toUpperCase();
  const instrument =
    instParam === "UKULELE" || instParam === "GUITAR"
      ? instParam
      : (user.settings?.activeInstrument ?? "GUITAR");

  const levelParam = request.nextUrl.searchParams.get("level")?.toUpperCase();
  const levelFilter =
    levelParam === "BEGINNER" ||
    levelParam === "INTERMEDIATE" ||
    levelParam === "ADVANCED"
      ? levelParam
      : undefined;

  const ukeTypeParam = request.nextUrl.searchParams.get("ukuleleType")?.toUpperCase();
  const ukeTypeFilter =
    ukeTypeParam === "HIGH_G" ||
    ukeTypeParam === "LOW_G" ||
    ukeTypeParam === "BARITONE"
      ? ukeTypeParam
      : undefined;

  const playableOnly = request.nextUrl.searchParams.get("playableOnly") === "true";
  const allowEasy = request.nextUrl.searchParams.get("easyMode") === "true";

  const [songs, profile] = await Promise.all([
    prisma.song.findMany({
      where: {
        instrument,
        ...(levelFilter ? { level: levelFilter } : {}),
        ...(instrument === "UKULELE" && ukeTypeFilter
          ? { ukuleleType: ukeTypeFilter }
          : {}),
        OR: [{ isPublic: true }, { createdByUserId: user.id }],
      },
      orderBy: [{ level: "asc" }, { title: "asc" }],
    }),
    prisma.instrumentProfile.findUnique({
      where: { userId_instrument: { userId: user.id, instrument } },
      include: { knownChords: true, songProgress: true },
    }),
  ]);

  const knownChords = profile?.knownChords.map((c) => c.chordName) ?? [];
  const annotated = filterPlayableSongs(songs, knownChords, {
    instrument,
    simplificationMode: allowEasy ? "easy" : "full",
  });
  const progressMap = new Map(
    (profile?.songProgress ?? []).map((p) => [p.songId, p])
  );

  const items = (playableOnly ? annotated.playable : annotated.allAnnotated).map(
    (item) => ({
      ...item.song,
      playability: item.playability,
      missingChords: item.missingChords,
      progress: progressMap.get(item.song.id) ?? null,
    })
  );

  return NextResponse.json({
    instrument,
    knownChords,
    playableCount: annotated.playable.length,
    oneAwayCount: annotated.oneAway.length,
    songs: items,
  });
}
