import { NextRequest, NextResponse } from "next/server";
import { getSessionAccount } from "@/lib/auth";
import {
  verifyLocalUploadToken,
  writeLocalJournalFile,
} from "@/lib/journal-local-storage";
import {
  isAllowedJournalMimeType,
  isValidJournalStoragePath,
  JOURNAL_MAX_BYTES,
} from "@/core/journal/quota";

export async function PUT(request: NextRequest) {
  try {
    const user = await getSessionAccount();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const storagePath = request.nextUrl.searchParams.get("path") ?? "";
    const token = request.headers.get("x-upload-token") ?? "";
    const contentType = request.headers.get("content-type") ?? "";
    const contentLengthHeader = request.headers.get("content-length");

    if (
      !isValidJournalStoragePath(user.id, storagePath) ||
      !verifyLocalUploadToken(user.id, storagePath, token)
    ) {
      return NextResponse.json(
        { error: "Invalid or expired upload token." },
        { status: 403 }
      );
    }

    if (contentType && !isAllowedJournalMimeType(contentType)) {
      return NextResponse.json(
        { error: "Unsupported media MIME type." },
        { status: 400 }
      );
    }

    if (contentLengthHeader) {
      const declaredLen = Number(contentLengthHeader);
      if (Number.isFinite(declaredLen) && declaredLen > JOURNAL_MAX_BYTES) {
        return NextResponse.json(
          { error: "Media payload exceeds free-tier cap." },
          { status: 413 }
        );
      }
    }

    const buffer = Buffer.from(await request.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > JOURNAL_MAX_BYTES) {
      return NextResponse.json(
        { error: "Media payload exceeds free-tier cap." },
        { status: 413 }
      );
    }

    const saved = await writeLocalJournalFile(storagePath, buffer);
    if (!saved) {
      return NextResponse.json({ error: "Invalid storage path." }, { status: 400 });
    }

    return NextResponse.json({ ok: true, sizeBytes: buffer.byteLength });
  } catch (error) {
    console.error("Journal local upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload journal media." },
      { status: 500 }
    );
  }
}
