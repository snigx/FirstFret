import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSignedJournalUpload } from "@/lib/journal-local-storage";
import {
  checkJournalQuota,
  isAllowedJournalMimeType,
  JOURNAL_MAX_BYTES,
  JOURNAL_MAX_CLIPS,
  JOURNAL_MAX_DURATION_SEC,
} from "@/core/journal/quota";

const uploadUrlSchema = z
  .object({
    instrument: z.enum(["GUITAR", "UKULELE"]).optional(),
    mediaType: z.enum(["AUDIO", "VIDEO"]).default("AUDIO"),
    mimeType: z.string().trim().min(3).max(80),
    sizeBytes: z.number().int().min(1).max(JOURNAL_MAX_BYTES),
    durationSeconds: z.number().int().min(1).max(JOURNAL_MAX_DURATION_SEC),
  })
  .refine(
    (data) => isAllowedJournalMimeType(data.mimeType, data.mediaType),
    "Unsupported media MIME type"
  );

function inferExtension(mimeType: string, mediaType: "AUDIO" | "VIDEO"): string {
  if (mimeType.includes("mp4")) return mediaType === "AUDIO" ? "m4a" : "mp4";
  if (mimeType.includes("wav")) return "wav";
  return "webm";
}

export async function POST(request: NextRequest) {
  const user = await getSessionAccount();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = uploadUrlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid journal upload request.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const aggregate = await prisma.journalEntry.aggregate({
    where: { userId: user.id },
    _count: { id: true },
    _sum: { sizeBytes: true },
  });

  const usedClips = aggregate._count.id;
  const usedBytes = aggregate._sum.sizeBytes ?? 0;
  const quota = checkJournalQuota(usedClips, usedBytes, parsed.data.sizeBytes);

  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: quota.reason,
        quota: {
          usedClips,
          usedBytes,
          maxClips: JOURNAL_MAX_CLIPS,
          maxBytes: JOURNAL_MAX_BYTES,
        },
      },
      { status: 413 }
    );
  }

  const ext = inferExtension(parsed.data.mimeType, parsed.data.mediaType);
  const storagePath = `journal/${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const signed = await createSignedJournalUpload({
    userId: user.id,
    storagePath,
  });

  return NextResponse.json({
    ...signed,
    quota: {
      usedClips,
      usedBytes,
      maxClips: JOURNAL_MAX_CLIPS,
      maxBytes: JOURNAL_MAX_BYTES,
    },
  });
}
