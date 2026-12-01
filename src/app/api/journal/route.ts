import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  deleteJournalStoredObject,
  getJournalSignedPlaybackUrl,
  getStoredJournalFileByteSize,
} from "@/lib/journal-local-storage";
import {
  checkJournalQuota,
  getNextMilestoneSuggestion,
  JOURNAL_MAX_BYTES,
  JOURNAL_MAX_CLIPS,
  JOURNAL_MAX_DURATION_SEC,
} from "@/core/journal/quota";

const createEntrySchema = z.object({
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
});

export async function GET(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const instParam = request.nextUrl.searchParams.get("instrument")?.toUpperCase();
  const instrument =
    instParam === "GUITAR" || instParam === "UKULELE"
      ? instParam
      : undefined;

  const [entries, aggregate, allTags] = await Promise.all([
    prisma.journalEntry.findMany({
      where: {
        userId: user.id,
        ...(instrument ? { instrument } : {}),
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.journalEntry.aggregate({
      where: { userId: user.id },
      _count: { id: true },
      _sum: { sizeBytes: true },
    }),
    prisma.journalEntry.findMany({
      where: { userId: user.id },
      select: { milestoneTag: true },
    }),
  ]);

  const enriched = await Promise.all(
    entries.map(async (entry) => ({
      ...entry,
      playbackUrl: await getJournalSignedPlaybackUrl(entry.storagePath, entry.id),
    }))
  );

  const usedClips = aggregate._count.id;
  const usedBytes = aggregate._sum.sizeBytes ?? 0;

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
      allTags.map((t) => t.milestoneTag)
    ),
  });
}

export async function POST(request: NextRequest) {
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

  if (!parsed.data.storagePath.startsWith(`journal/${user.id}/`)) {
    return NextResponse.json({ error: "Invalid journal storage path." }, { status: 403 });
  }

  // Verify actual stored size when hosted in local fallback storage
  const localStoredBytes = await getStoredJournalFileByteSize(parsed.data.storagePath);
  const verifiedSizeBytes =
    localStoredBytes !== null ? localStoredBytes : parsed.data.sizeBytes;

  const aggregate = await prisma.journalEntry.aggregate({
    where: { userId: user.id },
    _count: { id: true },
    _sum: { sizeBytes: true },
  });

  const usedClips = aggregate._count.id;
  const usedBytes = aggregate._sum.sizeBytes ?? 0;
  const quota = checkJournalQuota(usedClips, usedBytes, verifiedSizeBytes);
  if (!quota.allowed) {
    await deleteJournalStoredObject(parsed.data.storagePath);
    return NextResponse.json({ error: quota.reason }, { status: 413 });
  }

  const instrument =
    parsed.data.instrument ?? user.settings?.activeInstrument ?? "GUITAR";

  const entry = await prisma.journalEntry.create({
    data: {
      userId: user.id,
      instrument,
      mediaType: parsed.data.mediaType,
      storagePath: parsed.data.storagePath,
      mimeType: parsed.data.mimeType,
      sizeBytes: verifiedSizeBytes,
      durationSeconds: parsed.data.durationSeconds,
      milestoneTag: parsed.data.milestoneTag,
      chordOrSongRef: parsed.data.chordOrSongRef ?? null,
      bpm: parsed.data.bpm ?? null,
      notes: parsed.data.notes ?? null,
    },
  });

  const playbackUrl = await getJournalSignedPlaybackUrl(entry.storagePath, entry.id);

  return NextResponse.json(
    {
      entry: { ...entry, playbackUrl },
      quota: {
        usedClips: usedClips + 1,
        usedBytes: usedBytes + verifiedSizeBytes,
        maxClips: JOURNAL_MAX_CLIPS,
        maxBytes: JOURNAL_MAX_BYTES,
      },
    },
    { status: 201 }
  );
}
