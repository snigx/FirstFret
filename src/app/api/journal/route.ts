import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  deleteJournalStoredObject,
  getJournalSignedPlaybackUrl,
  getJournalSignedPlaybackUrls,
  getVerifiedJournalObjectByteSize,
} from "@/lib/journal-local-storage";
import {
  checkJournalQuota,
  getNextMilestoneSuggestion,
  isAllowedJournalMimeType,
  isValidJournalStoragePath,
  JOURNAL_MAX_BYTES,
  JOURNAL_MAX_CLIPS,
  JOURNAL_MAX_DURATION_SEC,
  sanitizeJournalPlaybackMime,
} from "@/core/journal/quota";

const createEntrySchema = z
  .object({
    instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
    mediaType: z.enum(["AUDIO", "VIDEO"]).default("AUDIO"),
    storagePath: z.string().trim().min(5).max(300),
    mimeType: z.string().trim().min(3).max(80),
    sizeBytes: z.number().int().min(1).max(JOURNAL_MAX_BYTES),
    durationSeconds: z.number().int().min(1).max(JOURNAL_MAX_DURATION_SEC),
    milestoneTag: z
      .enum(["DAY_1", "DAY_7", "DAY_30", "DAY_90", "CUSTOM"])
      .default("CUSTOM"),
    chordOrSongRef: z.string().trim().max(120).optional().nullable(),
    bpm: z.number().int().min(30).max(240).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .refine(
    (data) => isAllowedJournalMimeType(data.mimeType, data.mediaType),
    "Unsupported media MIME type"
  );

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
        : undefined;

    const allUserEntries = await prisma.journalEntry.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    const filteredEntries = instrument
      ? allUserEntries.filter((e) => e.instrument === instrument)
      : allUserEntries;

    const urlMap = await getJournalSignedPlaybackUrls(filteredEntries);
    const enriched = filteredEntries.map((entry) => ({
      ...entry,
      playbackUrl: urlMap.get(entry.id) ?? `/api/journal/file/${entry.id}`,
    }));

    const usedClips = allUserEntries.length;
    const usedBytes = allUserEntries.reduce((sum, e) => sum + e.sizeBytes, 0);

    return NextResponse.json({
      entries: enriched,
      quota: {
        usedClips,
        usedBytes,
        maxClips: JOURNAL_MAX_CLIPS,
        maxBytes: JOURNAL_MAX_BYTES,
      },
      suggestedMilestone: getNextMilestoneSuggestion(
        user.createdAt,
        allUserEntries.map((t) => t.milestoneTag)
      ),
    });
  } catch (error) {
    console.error("Journal list error:", error);
    return NextResponse.json(
      { error: "Unable to load practice journal." },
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
    const parsed = createEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid journal entry payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (!isValidJournalStoragePath(user.id, parsed.data.storagePath)) {
      return NextResponse.json(
        { error: "Invalid journal storage path." },
        { status: 403 }
      );
    }

    const verifiedSizeBytes = await getVerifiedJournalObjectByteSize(
      parsed.data.storagePath
    );
    if (
      verifiedSizeBytes === null ||
      verifiedSizeBytes <= 0 ||
      verifiedSizeBytes > JOURNAL_MAX_BYTES
    ) {
      await deleteJournalStoredObject(parsed.data.storagePath);
      return NextResponse.json(
        {
          error:
            verifiedSizeBytes && verifiedSizeBytes > JOURNAL_MAX_BYTES
              ? "Media payload exceeds free-tier cap."
              : "Uploaded journal recording was not found in storage.",
        },
        { status: verifiedSizeBytes && verifiedSizeBytes > JOURNAL_MAX_BYTES ? 413 : 400 }
      );
    }

    const instrument =
      parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";
    const safeMime = sanitizeJournalPlaybackMime(
      parsed.data.mimeType,
      parsed.data.mediaType
    );

    const txResult = await prisma.$transaction(async (tx) => {
      const existingByPath = await tx.journalEntry.findFirst({
        where: { storagePath: parsed.data.storagePath },
        select: { id: true },
      });
      if (existingByPath) {
        return { kind: "duplicate" as const };
      }

      const aggregate = await tx.journalEntry.aggregate({
        where: { userId: user.id },
        _count: { id: true },
        _sum: { sizeBytes: true },
      });
      const usedClips = aggregate._count.id;
      const usedBytes = aggregate._sum.sizeBytes ?? 0;
      const quota = checkJournalQuota(usedClips, usedBytes, verifiedSizeBytes);
      if (!quota.allowed) {
        return { kind: "quota" as const, reason: quota.reason };
      }

      const entry = await tx.journalEntry.create({
        data: {
          userId: user.id,
          instrument,
          mediaType: parsed.data.mediaType,
          storagePath: parsed.data.storagePath,
          mimeType: safeMime,
          sizeBytes: verifiedSizeBytes,
          durationSeconds: parsed.data.durationSeconds,
          milestoneTag: parsed.data.milestoneTag,
          chordOrSongRef: parsed.data.chordOrSongRef ?? null,
          bpm: parsed.data.bpm ?? null,
          notes: parsed.data.notes ?? null,
        },
      });
      return { kind: "ok" as const, entry, usedClips, usedBytes };
    }, { maxWait: 10_000, timeout: 25_000 });

    if (txResult.kind === "duplicate") {
      return NextResponse.json(
        { error: "This upload has already been recorded." },
        { status: 409 }
      );
    }

    if (txResult.kind === "quota") {
      await deleteJournalStoredObject(parsed.data.storagePath);
      return NextResponse.json({ error: txResult.reason }, { status: 413 });
    }

    const playbackUrl = await getJournalSignedPlaybackUrl(
      txResult.entry.storagePath,
      txResult.entry.id
    );

    return NextResponse.json(
      {
        entry: { ...txResult.entry, playbackUrl },
        quota: {
          usedClips: txResult.usedClips + 1,
          usedBytes: txResult.usedBytes + verifiedSizeBytes,
          maxClips: JOURNAL_MAX_CLIPS,
          maxBytes: JOURNAL_MAX_BYTES,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Journal create error:", error);
    return NextResponse.json(
      { error: "Unable to save journal entry." },
      { status: 500 }
    );
  }
}
