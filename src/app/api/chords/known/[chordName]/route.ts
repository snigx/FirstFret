import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ chordName: string }> }
) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { chordName: rawChord } = await context.params;
    const chordName = rawChord.trim();
    if (!chordName) {
      return NextResponse.json({ error: "Invalid chord name." }, { status: 400 });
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
    });
    if (!profile) {
      return NextResponse.json({ instrument, knownChords: [] });
    }

    await prisma.knownChord.deleteMany({
      where: { profileId: profile.id, chordName },
    });

    const all = await prisma.knownChord.findMany({
      where: { profileId: profile.id },
      orderBy: { learnedAt: "asc" },
    });

    return NextResponse.json({
      instrument,
      knownChords: all.map((k) => k.chordName),
    });
  } catch (error) {
    console.error("Delete known chord error:", error);
    return NextResponse.json(
      { error: "Unable to remove known chord." },
      { status: 500 }
    );
  }
}
