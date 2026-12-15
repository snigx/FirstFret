import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { computeUpdatedStreak } from "@/core/practice/routine";

const practiceSessionSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  durationSeconds: z.number().int().min(10).max(7200),
  blocksCompleted: z
    .array(
      z.object({
        type: z.string().trim().min(1).max(64),
        title: z.string().trim().min(1).max(160),
        durationSeconds: z.number().int().min(0).max(7200),
        accuracyPct: z.number().min(0).max(100).optional(),
      })
    )
    .max(25),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = practiceSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid practice session payload." },
        { status: 400 }
      );
    }

    const instrument =
      parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";

    const streakUpdate = computeUpdatedStreak({
      currentStreakDays: user.settings?.currentStreakDays ?? 0,
      longestStreakDays: user.settings?.longestStreakDays ?? 0,
      streakFreezeAvailable: user.settings?.streakFreezeAvailable ?? 1,
      lastPracticeDate: user.settings?.lastPracticeDate ?? null,
    });

    const [session, settings] = await prisma.$transaction([
      prisma.practiceSession.create({
        data: {
          userId: user.id,
          instrument,
          durationSeconds: parsed.data.durationSeconds,
          blocksCompleted: parsed.data.blocksCompleted,
        },
      }),
      prisma.userSettings.upsert({
        where: { userId: user.id },
        update: {
          currentStreakDays: streakUpdate.currentStreakDays,
          longestStreakDays: streakUpdate.longestStreakDays,
          streakFreezeAvailable: streakUpdate.streakFreezeAvailable,
          lastPracticeDate: streakUpdate.lastPracticeDate,
        },
        create: {
          userId: user.id,
          activeInstrument: instrument,
          currentStreakDays: streakUpdate.currentStreakDays,
          longestStreakDays: streakUpdate.longestStreakDays,
          streakFreezeAvailable: streakUpdate.streakFreezeAvailable,
          lastPracticeDate: streakUpdate.lastPracticeDate,
        },
      }),
    ]);

    return NextResponse.json(
      {
        session,
        settings,
        streakMeta: {
          usedFreeze: streakUpdate.usedFreeze,
          earnedFreeze: streakUpdate.earnedFreeze,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to record practice session:", err);
    return NextResponse.json(
      { error: "Unable to save practice session." },
      { status: 500 }
    );
  }
}
