import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";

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

  const [lessons, profile] = await Promise.all([
    prisma.lesson.findMany({
      where: {
        instrument,
        ...(levelFilter ? { level: levelFilter } : {}),
      },
      orderBy: [{ level: "asc" }, { moduleNumber: "asc" }, { lessonOrder: "asc" }],
    }),
    prisma.instrumentProfile.findUnique({
      where: { userId_instrument: { userId: user.id, instrument } },
      include: { lessonProgress: true },
    }),
  ]);

  const completedSet = new Set(
    (profile?.lessonProgress ?? [])
      .filter((lp) => lp.completed)
      .map((lp) => lp.lessonId)
  );

  const enriched = lessons.map((l) => ({
    ...l,
    completed: completedSet.has(l.id),
  }));

  return NextResponse.json({
    instrument,
    level: levelFilter ?? profile?.level ?? "BEGINNER",
    lessons: enriched,
  });
}
