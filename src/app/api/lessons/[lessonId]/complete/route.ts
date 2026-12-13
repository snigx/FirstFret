import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { getCachedLessonById, getCachedPublicSongs } from "@/lib/catalog-cache";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { filterPlayableSongs } from "@/core/chordpro";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await context.params;
  const [user, lesson, publicSongs] = await Promise.all([
    getSessionAccount(),
    getCachedLessonById(lessonId),
    getCachedPublicSongs(),
  ]);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const profile = await prisma.instrumentProfile.upsert({
    where: {
      userId_instrument: { userId: user.id, instrument: lesson.instrument },
    },
    update: {},
    create: {
      userId: user.id,
      instrument: lesson.instrument,
      level: "BEGINNER",
      activeTuningId: getDefaultTuningId(lesson.instrument),
      ukuleleType: lesson.instrument === "UKULELE" ? "HIGH_G" : null,
      guitarStyle: lesson.instrument === "GUITAR" ? "acoustic" : null,
    },
    include: {
      knownChords: { select: { chordName: true } },
    },
  });

  await Promise.all([
    prisma.userLessonProgress.upsert({
      where: {
        profileId_lessonId: { profileId: profile.id, lessonId: lesson.id },
      },
      update: { completed: true, completedAt: new Date(), lastAccessedAt: new Date() },
      create: {
        profileId: profile.id,
        lessonId: lesson.id,
        completed: true,
        completedAt: new Date(),
      },
    }),
    lesson.teachesChords.length > 0
      ? prisma.knownChord.createMany({
          data: lesson.teachesChords.map((chordName) => ({
            profileId: profile.id,
            chordName,
          })),
          skipDuplicates: true,
        })
      : Promise.resolve(),
    prisma.skillMastery.upsert({
      where: {
        profileId_skillKey: { profileId: profile.id, skillKey: lesson.skillKey },
      },
      update: { masteryScore: 100, displayName: lesson.title },
      create: {
        profileId: profile.id,
        skillKey: lesson.skillKey,
        displayName: lesson.title,
        masteryScore: 100,
      },
    }),
  ]);

  const knownChords = Array.from(
    new Set([
      ...profile.knownChords.map((k) => k.chordName),
      ...lesson.teachesChords,
    ])
  );
  const instrumentSongs = publicSongs.filter(
    (s) => s.instrument === lesson.instrument
  );
  const { playable } = filterPlayableSongs(instrumentSongs, knownChords);

  return NextResponse.json({
    ok: true,
    lessonId: lesson.id,
    unlockedChords: lesson.teachesChords,
    knownChords,
    playableSongsCount: playable.length,
  });
}
