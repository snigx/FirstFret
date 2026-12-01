import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";
import { parseChordPro } from "@/core/chordpro";
import { getDefaultTuningId } from "@/core/tunings/presets";

const customSongSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  ukuleleType: z.enum(["HIGH_G", "LOW_G", "BARITONE"]).nullable().optional(),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  chordProContent: z.string().trim().min(5).max(20000),
});

export async function POST(request: NextRequest) {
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

  const doc = parseChordPro(parsed.data.chordProContent);
  const instrument =
    parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";
  const ukuleleType =
    instrument === "UKULELE" ? (parsed.data.ukuleleType ?? "HIGH_G") : null;
  const slug = `custom-${user.id.slice(-6)}-${Date.now()}`;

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
}
