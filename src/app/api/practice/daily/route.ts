import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import {
  generateDailyRoutine,
  type RoutineDurationMinutes,
} from "@/core/practice/routine";

export async function GET(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const instrumentParam = request.nextUrl.searchParams
    .get("instrument")
    ?.toUpperCase();
  const instrument =
    instrumentParam === "UKULELE" || instrumentParam === "GUITAR"
      ? instrumentParam
      : (user.settings?.activeInstrument ?? "GUITAR");

  const rawDuration = Number(
    request.nextUrl.searchParams.get("duration") ??
      user.settings?.dailyGoalMinutes ??
      15
  );
  const durationMinutes: RoutineDurationMinutes =
    rawDuration === 10 || rawDuration === 20 || rawDuration === 30
      ? rawDuration
      : 15;

  const [profile, songs] = await Promise.all([
    prisma.instrumentProfile.findUnique({
      where: { userId_instrument: { userId: user.id, instrument } },
      include: {
        knownChords: true,
        skillMasteries: true,
        srsCards: {
          where: { dueAt: { lte: new Date() } },
          orderBy: { dueAt: "asc" },
          take: 10,
        },
      },
    }),
    prisma.song.findMany({
      where: {
        instrument,
        OR: [{ isPublic: true }, { createdByUserId: user.id }],
      },
      select: {
        id: true,
        slug: true,
        title: true,
        artist: true,
        instrument: true,
        level: true,
        requiredChords: true,
        bpm: true,
        isPublic: true,
      },
    }),
  ]);

  const routine = generateDailyRoutine({
    instrument,
    level: profile?.level ?? "BEGINNER",
    knownChords: profile?.knownChords.map((c) => c.chordName) ?? [],
    skillMasteries: profile?.skillMasteries ?? [],
    songs,
    durationMinutes,
    dueSrsReviews: profile?.srsCards ?? [],
  });

  return NextResponse.json({
    routine,
    dueSrsCards: profile?.srsCards ?? [],
    streak: {
      currentStreakDays: user.settings?.currentStreakDays ?? 0,
      longestStreakDays: user.settings?.longestStreakDays ?? 0,
      streakFreezeAvailable: user.settings?.streakFreezeAvailable ?? 1,
    },
  });
}
