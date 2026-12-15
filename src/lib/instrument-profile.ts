import type { InstrumentProfile, InstrumentType } from "@prisma/client";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { prisma } from "./prisma";

/**
 * Returns the existing instrument profile for `instrument` or creates one with
 * sensible defaults if missing, avoiding redundant upsert writes on every request.
 */
export async function ensureInstrumentProfile(
  userId: string,
  instrument: InstrumentType,
  existingProfiles?: Pick<InstrumentProfile, "id" | "instrument" | "activeTuningId">[]
): Promise<Pick<InstrumentProfile, "id" | "instrument" | "activeTuningId">> {
  const found = existingProfiles?.find((p) => p.instrument === instrument);
  if (found) {
    return found;
  }

  return prisma.instrumentProfile.upsert({
    where: { userId_instrument: { userId, instrument } },
    update: {},
    create: {
      userId,
      instrument,
      level: "BEGINNER",
      activeTuningId: getDefaultTuningId(instrument),
      ukuleleType: instrument === "UKULELE" ? "HIGH_G" : null,
      guitarStyle: instrument === "GUITAR" ? "acoustic" : null,
    },
    select: {
      id: true,
      instrument: true,
      activeTuningId: true,
    },
  });
}
