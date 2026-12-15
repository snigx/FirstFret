import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionWithProfiles } from "@/lib/auth";
import { getCachedPublicSongById } from "@/lib/catalog-cache";
import { getDefaultTuningId } from "@/core/tunings/presets";

const songProgressSchema = z.object({
  tempoPct: z.number().int().min(25).max(125).optional(),
  isFavorite: z.boolean().optional(),
  incrementPlay: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ songId: string }> }
) {
  try {
    const { songId } = await context.params;
    const [user, cachedPublic, body] = await Promise.all([
      getSessionWithProfiles(),
      getCachedPublicSongById(songId),
      request.json().catch(() => null),
    ]);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = songProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid progress payload." }, { status: 400 });
    }

    const song =
      cachedPublic ??
      (await prisma.song.findUnique({
        where: { id: songId },
        select: {
          id: true,
          instrument: true,
          isPublic: true,
          createdByUserId: true,
        },
      }));
    if (!song || (!song.isPublic && song.createdByUserId !== user.id)) {
      return NextResponse.json({ error: "Song not found." }, { status: 404 });
    }

    let profile = user.instrumentProfiles.find(
      (p) => p.instrument === song.instrument
    );
    if (!profile) {
      profile = await prisma.instrumentProfile.upsert({
        where: {
          userId_instrument: { userId: user.id, instrument: song.instrument },
        },
        update: {},
        create: {
          userId: user.id,
          instrument: song.instrument,
          level: "BEGINNER",
          activeTuningId: getDefaultTuningId(song.instrument),
          ukuleleType: song.instrument === "UKULELE" ? "HIGH_G" : null,
          guitarStyle: song.instrument === "GUITAR" ? "acoustic" : null,
        },
      });
    }

    const existing = await prisma.userSongProgress.findUnique({
      where: { profileId_songId: { profileId: profile.id, songId: song.id } },
    });

    const nextMaxTempo = Math.max(
      existing?.maxCleanTempoPct ?? 50,
      parsed.data.tempoPct ?? 50
    );

    const progress = await prisma.userSongProgress.upsert({
      where: { profileId_songId: { profileId: profile.id, songId: song.id } },
      update: {
        maxCleanTempoPct: nextMaxTempo,
        playCount:
          (existing?.playCount ?? 0) + (parsed.data.incrementPlay ? 1 : 0),
        ...(parsed.data.isFavorite !== undefined
          ? { isFavorite: parsed.data.isFavorite }
          : {}),
        lastPlayedAt: new Date(),
      },
      create: {
        profileId: profile.id,
        songId: song.id,
        maxCleanTempoPct: nextMaxTempo,
        playCount: parsed.data.incrementPlay ? 1 : 0,
        isFavorite: parsed.data.isFavorite ?? false,
      },
    });

    return NextResponse.json({ progress });
  } catch (error) {
    console.error("Song progress error:", error);
    return NextResponse.json(
      { error: "Unable to save song progress." },
      { status: 500 }
    );
  }
}
