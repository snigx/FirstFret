import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { getCachedAllLessons } from "@/lib/catalog-cache";

export async function GET(request: NextRequest) {
  try {
    const [user, allLessons] = await Promise.all([
      getSessionAccount(),
      getCachedAllLessons(),
    ]);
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

    const lessons = allLessons.filter(
      (l) =>
        l.instrument === instrument && (!levelFilter || l.level === levelFilter)
    );

    const profile = await prisma.instrumentProfile.findUnique({
      where: { userId_instrument: { userId: user.id, instrument } },
      select: {
        level: true,
        lessonProgress: {
          where: { completed: true },
          select: { lessonId: true },
        },
      },
    });

    const completedSet = new Set(
      (profile?.lessonProgress ?? []).map((lp) => lp.lessonId)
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
  } catch (error) {
    console.error("Curriculum fetch error:", error);
    return NextResponse.json(
      { error: "Unable to load curriculum." },
      { status: 500 }
    );
  }
}
