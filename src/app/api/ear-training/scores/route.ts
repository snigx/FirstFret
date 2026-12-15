import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionAccount } from "@/lib/auth";

const scoreSchema = z.object({
  instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
  drillType: z.enum(["INTERVAL", "CHORD_QUALITY", "TUNE_BY_EAR"]),
  correct: z.number().int().min(0).max(100),
  total: z.number().int().min(1).max(100),
});

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const instParam = request.nextUrl.searchParams.get("instrument")?.toUpperCase();
    const instrument =
      instParam === "GUITAR" || instParam === "UKULELE"
        ? instParam
        : (user.settings?.activeInstrument ?? "GUITAR");

    const scores = await prisma.earTrainingScore.findMany({
      where: { userId: user.id, instrument },
      orderBy: { recordedAt: "desc" },
      take: 20,
    });

    return NextResponse.json({ scores });
  } catch (err) {
    console.error("Failed to fetch ear training scores:", err);
    return NextResponse.json(
      { error: "Unable to load ear training scores." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = scoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid ear training score." }, { status: 400 });
    }

    const instrument =
      parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";

    const record = await prisma.earTrainingScore.create({
      data: {
        userId: user.id,
        instrument,
        drillType: parsed.data.drillType,
        correct: Math.min(parsed.data.correct, parsed.data.total),
        total: parsed.data.total,
      },
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    console.error("Failed to save ear training score:", err);
    return NextResponse.json(
      { error: "Unable to save ear training score." },
      { status: 500 }
    );
  }
}
