import { NextRequest, NextResponse } from "next/server";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { getCardRetrievabilityPct } from "@/core/srs/scheduler";

const DEFAULT_STARTER_CARDS = {
  GUITAR: [
    { cardType: "CHORD_PAIR", itemKey: "Em-A", displayName: "Chord Switch: Em ↔ A" },
    { cardType: "CHORD_PAIR", itemKey: "G-D", displayName: "Chord Switch: G ↔ D" },
    { cardType: "RHYTHM", itemKey: "d-du-udu", displayName: "Rhythm: D-DU-UDU" },
    { cardType: "SCALE", itemKey: "a-minor-pentatonic", displayName: "Scale: A Minor Pentatonic" },
  ],
  UKULELE: [
    { cardType: "CHORD_PAIR", itemKey: "C-Am", displayName: "Chord Switch: C ↔ Am" },
    { cardType: "CHORD_PAIR", itemKey: "F-G7", displayName: "Chord Switch: F ↔ G7" },
    { cardType: "RHYTHM", itemKey: "island-strum", displayName: "Rhythm: Island Strum" },
    { cardType: "SCALE", itemKey: "c-major", displayName: "Scale: C Major Open" },
  ],
} as const;

export async function GET(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const instParam = request.nextUrl.searchParams.get("instrument")?.toUpperCase();
  const instrument =
    instParam === "GUITAR" || instParam === "UKULELE"
      ? instParam
      : (user.settings?.activeInstrument ?? "GUITAR");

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

  let cards = await prisma.srsCard.findMany({
    where: { profileId: profile.id },
    orderBy: [{ dueAt: "asc" }, { displayName: "asc" }],
  });

  if (cards.length === 0) {
    const now = new Date();
    await prisma.srsCard.createMany({
      data: DEFAULT_STARTER_CARDS[instrument].map((c) => ({
        profileId: profile.id,
        cardType: c.cardType,
        itemKey: c.itemKey,
        displayName: c.displayName,
        dueAt: now,
      })),
      skipDuplicates: true,
    });
    cards = await prisma.srsCard.findMany({
      where: { profileId: profile.id },
      orderBy: [{ dueAt: "asc" }, { displayName: "asc" }],
    });
  }

  const now = new Date();
  const annotated = cards.map((card) => ({
    ...card,
    isDue: card.dueAt.getTime() <= now.getTime(),
    retrievabilityPct: getCardRetrievabilityPct(card, now),
  }));

  const dueCards = annotated.filter((c) => c.isDue);
  const averageRetrievabilityPct =
    annotated.length > 0
      ? Math.round(
          annotated.reduce((acc, c) => acc + c.retrievabilityPct, 0) /
            annotated.length
        )
      : 100;

  return NextResponse.json({
    instrument,
    dueCards,
    allCards: annotated,
    totalDue: dueCards.length,
    averageRetrievabilityPct,
  });
}
