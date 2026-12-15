import { NextRequest, NextResponse } from "next/server";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  hasSupabaseAdminStorage,
  getJournalSignedPlaybackUrl,
  readLocalJournalFile,
} from "@/lib/journal-local-storage";
import { sanitizeJournalPlaybackMime } from "@/core/journal/quota";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const entry = await prisma.journalEntry.findFirst({
      where: { id, userId: user.id },
    });

    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }

    if (hasSupabaseAdminStorage()) {
      const signed = await getJournalSignedPlaybackUrl(entry.storagePath, entry.id);
      if (!signed.startsWith("/api/journal/file/")) {
        return NextResponse.redirect(signed);
      }
    }

    const data = await readLocalJournalFile(entry.storagePath);
    if (!data) {
      return NextResponse.json({ error: "Media file not found." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": sanitizeJournalPlaybackMime(entry.mimeType, entry.mediaType),
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Content-Length": String(data.byteLength),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Journal file playback error:", error);
    return NextResponse.json(
      { error: "Unable to stream journal recording." },
      { status: 500 }
    );
  }
}
