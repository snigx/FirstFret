import { NextRequest, NextResponse } from "next/server";
import { getSessionWithProfiles } from "@/lib/auth";
import { ensureInstrumentProfile } from "@/lib/instrument-profile";
import { loadAnnotatedSrsQueue } from "@/lib/srs-queue";

export async function GET(request: NextRequest) {
  try {
    const user = await getSessionWithProfiles();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const instParam = request.nextUrl.searchParams.get("instrument")?.toUpperCase();
    const instrument =
      instParam === "GUITAR" || instParam === "UKULELE"
        ? instParam
        : (user.settings?.activeInstrument ?? "GUITAR");

    const profile = await ensureInstrumentProfile(
      user.id,
      instrument,
      user.instrumentProfiles
    );

    const queue = await loadAnnotatedSrsQueue(profile.id, instrument);

    return NextResponse.json({
      instrument,
      ...queue,
    });
  } catch (err) {
    console.error("Failed to load SRS due cards:", err);
    return NextResponse.json(
      { error: "Unable to load review queue." },
      { status: 500 }
    );
  }
}
