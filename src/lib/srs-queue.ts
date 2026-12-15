import type { InstrumentType } from "@prisma/client";
import { getCardRetrievabilityPct } from "@/core/srs/scheduler";
import { prisma } from "./prisma";

export const DEFAULT_STARTER_SRS_CARDS = {
  GUITAR: [
    { cardType: "CHORD_PAIR", itemKey: "Em-A", displayName: "Chord Switch: Em ↔ A" },
    { cardType: "CHORD_PAIR", itemKey: "G-D", displayName: "Chord Switch: G ↔ D" },
    { cardType: "RHYTHM", itemKey: "d-du-udu", displayName: "Rhythm: D-DU-UDU" },
    {
      cardType: "SCALE",
      itemKey: "a-minor-pentatonic",
      displayName: "Scale: A Minor Pentatonic",
    },
  ],
  UKULELE: [
    { cardType: "CHORD_PAIR", itemKey: "C-Am", displayName: "Chord Switch: C ↔ Am" },
    { cardType: "CHORD_PAIR", itemKey: "F-G7", displayName: "Chord Switch: F ↔ G7" },
    { cardType: "RHYTHM", itemKey: "island-strum", displayName: "Rhythm: Island Strum" },
    { cardType: "SCALE", itemKey: "c-major", displayName: "Scale: C Major Open" },
  ],
} as const;

export async function loadAnnotatedSrsQueue(
  profileId: string,
  instrument: InstrumentType
) {
  let cards = await prisma.srsCard.findMany({
    where: { profileId },
    orderBy: [{ dueAt: "asc" }, { displayName: "asc" }],
  });

  if (cards.length === 0) {
    const now = new Date();
    await prisma.srsCard.createMany({
      data: DEFAULT_STARTER_SRS_CARDS[instrument].map((c) => ({
        profileId,
        cardType: c.cardType,
        itemKey: c.itemKey,
        displayName: c.displayName,
        dueAt: now,
      })),
      skipDuplicates: true,
    });
    cards = await prisma.srsCard.findMany({
      where: { profileId },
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

  return {
    dueCards,
    allCards: annotated,
    totalDue: dueCards.length,
    averageRetrievabilityPct,
  };
}
