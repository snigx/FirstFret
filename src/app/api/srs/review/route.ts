import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDefaultTuningId } from "@/core/tunings/presets";
import {
  getCardRetrievabilityPct,
  mapPerformanceToFsrsRating,
  scheduleNextSrsCard,
} from "@/core/srs/scheduler";

const reviewSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  cardType: z.enum(["CHORD_PAIR", "SCALE", "SONG", "RHYTHM"]),
  itemKey: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(120).optional(),
  manualRating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  accuracyPct: z.number().min(0).max(100).optional(),
  achievedTempoPct: z.number().min(0).max(150).optional(),
});

export async function POST(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid SRS review payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const instrument =
    parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";

  const profile = await prisma.instrumentProfile.upsert({
    where: { userId_instrument: { userId: user.id, instrument } },
    update: {},
    create: {
      userId: user.id,
      instrument,
      level: "BEGINNER",
      activeTuningId: getDefaultTuningId(instrument),
      ukuleleType: instrument === "UKULELE" ? "HIGH_G" : null,
      guitarStyle: instrument === "GUITAR" ? "acoustic" : null,
    },
  });

  const existing = await prisma.srsCard.findUnique({
    where: {
      profileId_cardType_itemKey: {
        profileId: profile.id,
        cardType: parsed.data.cardType,
        itemKey: parsed.data.itemKey,
      },
    },
  });

  const now = new Date();
  const grade = mapPerformanceToFsrsRating({
    manualRating: parsed.data.manualRating,
    accuracyPct: parsed.data.accuracyPct,
    achievedTempoPct: parsed.data.achievedTempoPct,
  });

  const scheduled = scheduleNextSrsCard(existing, grade, now);
  const displayName =
    parsed.data.displayName ??
    existing?.displayName ??
    `${parsed.data.cardType}: ${parsed.data.itemKey}`;

  const updated = await prisma.srsCard.upsert({
    where: {
      profileId_cardType_itemKey: {
        profileId: profile.id,
        cardType: parsed.data.cardType,
        itemKey: parsed.data.itemKey,
      },
    },
    update: {
      displayName,
      dueAt: scheduled.dueAt,
      stability: scheduled.stability,
      difficulty: scheduled.difficulty,
      elapsedDays: scheduled.elapsedDays,
      scheduledDays: scheduled.scheduledDays,
      reps: scheduled.reps,
      lapses: scheduled.lapses,
      state: scheduled.state,
      lastReviewAt: scheduled.lastReviewAt ?? now,
    },
    create: {
      profileId: profile.id,
      cardType: parsed.data.cardType,
      itemKey: parsed.data.itemKey,
      displayName,
      dueAt: scheduled.dueAt,
      stability: scheduled.stability,
      difficulty: scheduled.difficulty,
      elapsedDays: scheduled.elapsedDays,
      scheduledDays: scheduled.scheduledDays,
      reps: scheduled.reps,
      lapses: scheduled.lapses,
      state: scheduled.state,
      lastReviewAt: scheduled.lastReviewAt ?? now,
    },
  });

  return NextResponse.json({
    card: {
      ...updated,
      isDue: updated.dueAt.getTime() <= now.getTime(),
      retrievabilityPct: getCardRetrievabilityPct(updated, now),
    },
  });
}
