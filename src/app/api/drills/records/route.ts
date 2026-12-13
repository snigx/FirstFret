import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { computeMasteryFromDrill } from "@/core/practice/routine";
import { getDefaultTuningId } from "@/core/tunings/presets";

const createDrillSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  drillType: z.enum([
    "OMC",
    "PERFECT_FAST",
    "CHORD_PERFECT",
    "SCALE_RUNNER",
    "FRETBOARD_SPRINT",
    "RHYTHM_LOCK",
    "SILENT_BARS",
    "RHYTHM_PYRAMID",
    "CHORD_CHROMAGRAM",
  ]),
  targetKey: z.string().trim().min(1).max(64),
  score: z.number().int().min(0).max(500),
  bpm: z.number().int().min(30).max(240).optional(),
  accuracyPct: z.number().min(0).max(100).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const drillType = request.nextUrl.searchParams.get("drillType") ?? undefined;
  const targetKey = request.nextUrl.searchParams.get("targetKey") ?? undefined;
  const instrumentParam = request.nextUrl.searchParams
    .get("instrument")
    ?.toUpperCase();
  const instrument =
    instrumentParam === "GUITAR" || instrumentParam === "UKULELE"
      ? instrumentParam
      : (user.settings?.activeInstrument ?? "GUITAR");

  const records = await prisma.drillRecord.findMany({
    where: {
      userId: user.id,
      instrument,
      ...(drillType ? { drillType } : {}),
      ...(targetKey ? { targetKey } : {}),
    },
    orderBy: { recordedAt: "desc" },
    take: 25,
  });

  const personalBest = records.reduce(
    (max, r) => (r.score > max ? r.score : max),
    0
  );

  return NextResponse.json({ records, personalBest });
}

export async function POST(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createDrillSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid drill record.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const instrument =
    parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";

  const skillKey = `${parsed.data.drillType.toLowerCase()}:${parsed.data.targetKey}`;
  const displayName =
    parsed.data.drillType === "OMC"
      ? `One-Minute Changes (${parsed.data.targetKey.replace("-", " ↔ ")})`
      : parsed.data.drillType === "CHORD_PERFECT"
        ? `Chord Perfect (${parsed.data.targetKey})`
        : parsed.data.drillType === "SCALE_RUNNER"
          ? `Scale Runner (${parsed.data.targetKey})`
          : parsed.data.drillType === "FRETBOARD_SPRINT"
            ? `Fretboard Sprint (${parsed.data.targetKey})`
            : parsed.data.drillType === "RHYTHM_LOCK" ||
                parsed.data.drillType === "SILENT_BARS" ||
                parsed.data.drillType === "RHYTHM_PYRAMID"
              ? `Rhythm (${parsed.data.targetKey})`
              : parsed.data.drillType === "CHORD_CHROMAGRAM"
                ? `Open-Chord Recognition (${parsed.data.targetKey})`
                : `Perfect Fast Changes (${parsed.data.targetKey.replace("-", " ↔ ")})`;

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
    include: {
      skillMasteries: {
        where: { skillKey },
        take: 1,
      },
    },
  });

  const existingMastery = profile.skillMasteries[0] ?? null;

  const bestScore = Math.max(
    existingMastery?.bestMetric ?? 0,
    parsed.data.score
  );
  const nextMasteryScore = Math.max(
    existingMastery?.masteryScore ?? 0,
    computeMasteryFromDrill(parsed.data.drillType, bestScore)
  );

  const [record, skillMastery] = await prisma.$transaction([
    prisma.drillRecord.create({
      data: {
        userId: user.id,
        instrument,
        drillType: parsed.data.drillType,
        targetKey: parsed.data.targetKey,
        score: parsed.data.score,
        bpm: parsed.data.bpm ?? null,
        accuracyPct: parsed.data.accuracyPct ?? null,
      },
    }),
    prisma.skillMastery.upsert({
      where: { profileId_skillKey: { profileId: profile.id, skillKey } },
      update: {
        masteryScore: nextMasteryScore,
        bestMetric: bestScore,
        displayName,
      },
      create: {
        profileId: profile.id,
        skillKey,
        displayName,
        masteryScore: nextMasteryScore,
        bestMetric: bestScore,
      },
    }),
  ]);

  return NextResponse.json(
    { record, skillMastery, personalBest: bestScore },
    { status: 201 }
  );
}
