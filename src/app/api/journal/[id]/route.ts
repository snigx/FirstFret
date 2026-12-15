import { NextRequest, NextResponse } from "next/server";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteJournalStoredObject } from "@/lib/journal-local-storage";

export async function DELETE(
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

    await prisma.journalEntry.delete({ where: { id: entry.id } });
    await deleteJournalStoredObject(entry.storagePath);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Journal delete error:", error);
    return NextResponse.json(
      { error: "Unable to delete journal entry." },
      { status: 500 }
    );
  }
}
