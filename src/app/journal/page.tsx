import { redirect } from "next/navigation";
import { getSessionAccount } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getJournalSignedPlaybackUrls } from "@/lib/journal-local-storage";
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
  const rawEntries = await prisma.journalEntry.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const urlMap = await getJournalSignedPlaybackUrls(rawEntries);
  const initialEntries = rawEntries.map((e) => ({
    ...e,
    createdAt: e.createdAt.toISOString(),
    playbackUrl: urlMap.get(e.id) ?? `/api/journal/file/${e.id}`,
  }));

  const usedClips = rawEntries.length;
  const usedBytes = rawEntries.reduce((sum, e) => sum + e.sizeBytes, 0);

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
          usedClips,
          usedBytes,
          maxClips: JOURNAL_MAX_CLIPS,
          maxBytes: JOURNAL_MAX_BYTES,
        }}
        initialSuggestedMilestone={suggested}
      />
    </AppShell>
  );
}
