import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { parseChordPro } from "@/core/chordpro";
import { getDefaultTuningId } from "@/core/tunings/presets";

const MAX_CUSTOM_SONGS_PER_USER = 50;

const customSongSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  ukuleleType: z.enum(["HIGH_G", "LOW_G", "BARITONE"]).nullable().optional(),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  chordProContent: z.string().trim().min(5).max(20000),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = customSongSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide valid ChordPro song content." },
        { status: 400 }
      );
    }

    const existingCount = await prisma.song.count({
      where: { createdByUserId: user.id, isPublic: false },
    });
    if (existingCount >= MAX_CUSTOM_SONGS_PER_USER) {
      return NextResponse.json(
        {
          error: `Custom song limit reached (max ${MAX_CUSTOM_SONGS_PER_USER} custom songs).`,
        },
        { status: 413 }
      );
    }

    const doc = parseChordPro(parsed.data.chordProContent);
    const instrument =
      parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";
    const ukuleleType =
      instrument === "UKULELE" ? (parsed.data.ukuleleType ?? "HIGH_G") : null;
    const slug = `custom-${user.id.slice(-6)}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

    const song = await prisma.song.create({
      data: {
        slug,
        title: doc.title,
        artist: doc.artist,
        instrument,
        ukuleleType,
        level: parsed.data.level ?? "BEGINNER",
        bpm: doc.bpm,
        timeSignature: doc.timeSignature,
        tuningId: getDefaultTuningId(instrument, ukuleleType),
        capo: doc.capo,
        strummingPattern: doc.strummingPattern,
        requiredChords: doc.chords.length > 0 ? doc.chords : ["C"],
        chordProContent: parsed.data.chordProContent,
        isPublic: false,
        createdByUserId: user.id,
      },
    });

    return NextResponse.json({ song }, { status: 201 });
  } catch (error) {
    console.error("Create custom song error:", error);
    return NextResponse.json(
      { error: "Unable to save custom song right now." },
      { status: 500 }
    );
  }
}
