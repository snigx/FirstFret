import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { InstrumentType, Prisma } from "@prisma/client";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_JAM_PRESETS,
  type JamProgressionEntry,
  type JamStyle,
} from "@/core/jam/generator";

const createPresetSchema = z.object({
  title: z.string().trim().min(2).max(100),
  style: z.enum(["POP", "BLUES", "JAZZ", "ISLAND", "FOLK"]),
  instrument: z.enum(["GUITAR", "UKULELE"]),
  bpm: z.number().int().min(40).max(220),
  timeSignature: z.enum(["4/4", "3/4"]).default("4/4"),
  progressionJson: z
    .array(
      z.object({
        barNumber: z.number().int().min(1).max(64),
        chord: z.string().trim().min(1).max(20),
        beats: z.number().min(1).max(8),
      })
    )
    .min(1)
    .max(64),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionAccount();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawInstrument = req.nextUrl.searchParams.get("instrument")?.toUpperCase();
    const instrumentFilter: InstrumentType | null =
      rawInstrument === "GUITAR" || rawInstrument === "UKULELE"
        ? (rawInstrument as InstrumentType)
        : null;

    const whereClause: Prisma.JamTrackPresetWhereInput = {
      OR: [{ isPublic: true }, { userId: session.id }],
      ...(instrumentFilter ? { instrument: instrumentFilter } : {}),
    };

    let presets = await prisma.jamTrackPreset.findMany({
      where: whereClause,
      orderBy: [{ isPublic: "desc" }, { createdAt: "asc" }],
    });

    // Fallback to in-memory seed defaults if DB wasn't re-seeded yet
    if (presets.filter((p) => p.isPublic).length === 0) {
      const filteredDefaults = DEFAULT_JAM_PRESETS.filter(
        (p) => !instrumentFilter || p.instrument === instrumentFilter
      ).map((p) => ({
        ...p,
        userId: null,
        createdAt: new Date(),
      }));
      presets = [...filteredDefaults, ...presets] as typeof presets;
    }

    return NextResponse.json({
      presets: presets.map((p) => ({
        id: p.id,
        userId: p.userId,
        title: p.title,
        style: p.style as JamStyle,
        instrument: p.instrument,
        bpm: p.bpm,
        timeSignature: p.timeSignature,
        progressionJson: p.progressionJson as unknown as JamProgressionEntry[],
        isPublic: p.isPublic,
      })),
    });
  } catch (err) {
    console.error("Failed to fetch jam presets:", err);
    return NextResponse.json(
      { error: "Unable to load jam presets." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionAccount();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const parsed = createPresetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid jam preset parameters." },
        { status: 400 }
      );
    }

    const userCount = await prisma.jamTrackPreset.count({
      where: { userId: session.id },
    });
    if (userCount >= 40) {
      return NextResponse.json(
        { error: "Preset limit reached (max 40 custom jam charts)." },
        { status: 429 }
      );
    }

    const created = await prisma.jamTrackPreset.create({
      data: {
        userId: session.id,
        title: parsed.data.title,
        style: parsed.data.style,
        instrument: parsed.data.instrument as InstrumentType,
        bpm: parsed.data.bpm,
        timeSignature: parsed.data.timeSignature,
        progressionJson: parsed.data.progressionJson as unknown as Prisma.InputJsonValue,
        isPublic: false,
      },
    });

    return NextResponse.json(
      {
        preset: {
          id: created.id,
          userId: created.userId,
          title: created.title,
          style: created.style as JamStyle,
          instrument: created.instrument,
          bpm: created.bpm,
          timeSignature: created.timeSignature,
          progressionJson: created.progressionJson as unknown as JamProgressionEntry[],
          isPublic: created.isPublic,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Failed to create jam preset:", err);
    return NextResponse.json(
      { error: "Unable to save jam preset." },
      { status: 500 }
    );
  }
}
