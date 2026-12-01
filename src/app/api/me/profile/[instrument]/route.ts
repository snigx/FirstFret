import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { getDefaultTuningId } from "@/core/tunings/presets";

const profilePatchSchema = z.object({
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  activeTuningId: z.string().min(1).optional(),
  ukuleleType: z.enum(["HIGH_G", "LOW_G", "BARITONE"]).nullable().optional(),
  guitarStyle: z.enum(["acoustic", "electric"]).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ instrument: string }> }
) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { instrument: rawInstrument } = await context.params;
  const instrument = rawInstrument.toUpperCase();
  if (instrument !== "GUITAR" && instrument !== "UKULELE") {
    return NextResponse.json({ error: "Invalid instrument." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const computedTuning =
    parsed.data.activeTuningId ??
    (parsed.data.ukuleleType
      ? getDefaultTuningId("UKULELE", parsed.data.ukuleleType)
      : undefined);

  const profile = await prisma.instrumentProfile.upsert({
    where: {
      userId_instrument: {
        userId: user.id,
        instrument,
      },
    },
    update: {
      ...parsed.data,
      ...(computedTuning ? { activeTuningId: computedTuning } : {}),
    },
    create: {
      userId: user.id,
      instrument,
      level: parsed.data.level ?? "BEGINNER",
      activeTuningId:
        computedTuning ?? getDefaultTuningId(instrument, parsed.data.ukuleleType),
      ukuleleType: instrument === "UKULELE" ? (parsed.data.ukuleleType ?? "HIGH_G") : null,
      guitarStyle: instrument === "GUITAR" ? (parsed.data.guitarStyle ?? "acoustic") : null,
    },
  });

  return NextResponse.json({ profile });
}
