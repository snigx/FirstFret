import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionWithProfiles } from "@/lib/auth";
import { getDefaultTuningId, getTuningById } from "@/core/tunings/presets";

const profilePatchSchema = z.object({
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  activeTuningId: z.string().min(1).max(64).optional(),
  ukuleleType: z.enum(["HIGH_G", "LOW_G", "BARITONE"]).nullable().optional(),
  guitarStyle: z.enum(["acoustic", "electric"]).nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ instrument: string }> }
) {
  try {
    const user = await getSessionWithProfiles();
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

    if (parsed.data.activeTuningId) {
      const tuningPreset = getTuningById(parsed.data.activeTuningId);
      if (!tuningPreset || tuningPreset.instrument !== instrument) {
        return NextResponse.json(
          { error: "Invalid tuning preset for this instrument." },
          { status: 400 }
        );
      }
    }

    const scopedUkuleleType =
      instrument === "UKULELE" ? parsed.data.ukuleleType : undefined;
    const scopedGuitarStyle =
      instrument === "GUITAR" ? parsed.data.guitarStyle : undefined;

    const computedTuning =
      parsed.data.activeTuningId ??
      (scopedUkuleleType
        ? getDefaultTuningId("UKULELE", scopedUkuleleType)
        : undefined);

    const updateData = {
      ...(parsed.data.level ? { level: parsed.data.level } : {}),
      ...(scopedUkuleleType !== undefined
        ? { ukuleleType: scopedUkuleleType }
        : {}),
      ...(scopedGuitarStyle !== undefined
        ? { guitarStyle: scopedGuitarStyle }
        : {}),
      ...(computedTuning ? { activeTuningId: computedTuning } : {}),
    };

    const existing = user.instrumentProfiles.find(
      (p) => p.instrument === instrument
    );

    const profile = existing
      ? await prisma.instrumentProfile.update({
          where: { id: existing.id },
          data: updateData,
        })
      : await prisma.instrumentProfile.upsert({
          where: {
            userId_instrument: {
              userId: user.id,
              instrument,
            },
          },
          update: updateData,
          create: {
            userId: user.id,
            instrument,
            level: parsed.data.level ?? "BEGINNER",
            activeTuningId:
              computedTuning ?? getDefaultTuningId(instrument, scopedUkuleleType),
            ukuleleType:
              instrument === "UKULELE" ? (scopedUkuleleType ?? "HIGH_G") : null,
            guitarStyle:
              instrument === "GUITAR" ? (scopedGuitarStyle ?? "acoustic") : null,
          },
        });

    return NextResponse.json({ profile });
  } catch (error) {
    console.error("Update instrument profile error:", error);
    return NextResponse.json(
      { error: "Unable to update instrument profile." },
      { status: 500 }
    );
  }
}
