import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount, getSessionWithProfiles } from "@/lib/auth";
import { ensureInstrumentProfile } from "@/lib/instrument-profile";

const knownChordPostSchema = z.object({
  chordName: z.string().trim().min(1).max(24),
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
});

export async function GET(request: NextRequest) {
  try {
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
  } catch (err) {
    console.error("Failed to fetch known chords:", err);
    return NextResponse.json(
      { error: "Unable to load known chords." },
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
    const parsed = knownChordPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid chord payload." }, { status: 400 });
    }

    const instrument =
      parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";

    const profile = await ensureInstrumentProfile(
      user.id,
      instrument,
      user.instrumentProfiles
    );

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
  } catch (err) {
    console.error("Failed to add known chord:", err);
    return NextResponse.json(
      { error: "Unable to update known chords." },
      { status: 500 }
    );
  }
}
