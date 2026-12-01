import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { getDefaultTuningId } from "@/core/tunings/presets";

const knownChordPostSchema = z.object({
  chordName: z.string().trim().min(1).max(24),
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
});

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

  const profile = await prisma.instrumentProfile.findUnique({
    where: { userId_instrument: { userId: user.id, instrument } },
    include: { knownChords: { orderBy: { learnedAt: "asc" } } },
  });

  return NextResponse.json({
    instrument,
    knownChords: profile?.knownChords.map((k) => k.chordName) ?? [],
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = knownChordPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chord payload." }, { status: 400 });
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

  await prisma.knownChord.upsert({
    where: {
      profileId_chordName: {
        profileId: profile.id,
        chordName: parsed.data.chordName,
      },
    },
    update: {},
    create: {
      profileId: profile.id,
      chordName: parsed.data.chordName,
    },
  });

  const all = await prisma.knownChord.findMany({
    where: { profileId: profile.id },
    orderBy: { learnedAt: "asc" },
  });

  return NextResponse.json(
    {
      instrument,
      knownChords: all.map((k) => k.chordName),
    },
    { status: 201 }
  );
}
