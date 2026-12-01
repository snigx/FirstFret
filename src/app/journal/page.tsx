import { redirect } from "next/navigation";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getJournalSignedPlaybackUrl } from "@/lib/journal-local-storage";
import {
  getNextMilestoneSuggestion,
  JOURNAL_MAX_BYTES,
  JOURNAL_MAX_CLIPS,
} from "@/core/journal/quota";
import { AppShell } from "@/components/AppShell";
import { PracticeJournalClient } from "@/components/PracticeJournalClient";

export default async function JournalPage() {
  const user = await getSessionAccount();
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const activeInstrument = user.settings.activeInstrument;
  const [rawEntries, aggregate] = await Promise.all([
    prisma.journalEntry.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.journalEntry.aggregate({
      where: { userId: user.id },
      _count: { id: true },
      _sum: { sizeBytes: true },
    }),
  ]);

  const initialEntries = await Promise.all(
    rawEntries.map(async (e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
      playbackUrl: await getJournalSignedPlaybackUrl(e.storagePath, e.id),
    }))
  );

  const suggested = getNextMilestoneSuggestion(
    user.createdAt,
    rawEntries.map((e) => e.milestoneTag)
  );

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
        zenMode: user.settings.zenMode,
      }}
    >
      <PracticeJournalClient
        initialInstrument={activeInstrument}
        initialEntries={initialEntries}
        initialQuota={{
          usedClips: aggregate._count.id,
          usedBytes: aggregate._sum.sizeBytes ?? 0,
          maxClips: JOURNAL_MAX_CLIPS,
          maxBytes: JOURNAL_MAX_BYTES,
        }}
        initialSuggestedMilestone={suggested}
      />
    </AppShell>
  );
}
