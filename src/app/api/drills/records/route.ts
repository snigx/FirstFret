import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount, getSessionWithProfiles } from "@/lib/auth";
import { computeMasteryFromDrill } from "@/core/practice/routine";
import { ensureInstrumentProfile } from "@/lib/instrument-profile";
import { formatDrillDisplayName } from "@/core/practice/drill-labels";

const DRILL_TYPES = [
  "OMC",
  "PERFECT_FAST",
  "CHORD_PERFECT",
  "SCALE_RUNNER",
  "FRETBOARD_SPRINT",
  "RHYTHM_LOCK",
  "SILENT_BARS",
  "RHYTHM_PYRAMID",
  "CHORD_CHROMAGRAM",
] as const;

const queryDrillSchema = z.object({
  drillType: z.enum(DRILL_TYPES).optional(),
  targetKey: z.string().trim().min(1).max(64).optional(),
});

const createDrillSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  drillType: z.enum(DRILL_TYPES),
  targetKey: z.string().trim().min(1).max(64),
  score: z.number().int().min(0).max(500),
  bpm: z.number().int().min(30).max(240).optional(),
  accuracyPct: z.number().min(0).max(100).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const queryParsed = queryDrillSchema.safeParse({
      drillType: request.nextUrl.searchParams.get("drillType") ?? undefined,
      targetKey: request.nextUrl.searchParams.get("targetKey") ?? undefined,
    });
    if (!queryParsed.success) {
      return NextResponse.json(
        { error: "Invalid drill query parameters." },
        { status: 400 }
      );
    }

    const { drillType, targetKey } = queryParsed.data;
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
  } catch (err) {
    console.error("Failed to fetch drill records:", err);
    return NextResponse.json(
      { error: "Unable to load drill records." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionWithProfiles();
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
    const displayName = formatDrillDisplayName(
      parsed.data.drillType,
      parsed.data.targetKey
    );

    const profile = await ensureInstrumentProfile(
      user.id,
      instrument,
      user.instrumentProfiles
    );

    const existingMastery = await prisma.skillMastery.findUnique({
      where: { profileId_skillKey: { profileId: profile.id, skillKey } },
    });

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
  } catch (err) {
    console.error("Failed to save drill record:", err);
    return NextResponse.json(
      { error: "Unable to save drill record." },
      { status: 500 }
    );
  }
}
