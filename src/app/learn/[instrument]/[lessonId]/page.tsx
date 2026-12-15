import { notFound, redirect } from "next/navigation";
import { getSessionWithProfiles } from "@/lib/auth";
import { getCachedLessonById } from "@/lib/catalog-cache";
import { prisma } from "@/lib/prisma";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { AppShell } from "@/components/AppShell";
import {
  LessonPlayerClient,
  type LessonContentPayload,
} from "@/components/LessonPlayerClient";

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ instrument: string; lessonId: string }>;
}) {
  const { instrument, lessonId } = await params;
  const normalizedInst = instrument.toLowerCase();
  if (normalizedInst !== "guitar" && normalizedInst !== "ukulele") {
    notFound();
  }

  const [user, lesson] = await Promise.all([
    getSessionWithProfiles(),
    getCachedLessonById(lessonId),
  ]);
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }
  if (!lesson || lesson.instrument.toLowerCase() !== normalizedInst) {
    notFound();
  }

  const profile = user.instrumentProfiles.find(
    (p) => p.instrument === lesson.instrument
  );
  const progress = profile
    ? await prisma.userLessonProgress.findUnique({
      where: {
        profileId_lessonId: { profileId: profile.id, lessonId: lesson.id },
      },
    })
    : null;

  const tuningId =
    profile?.activeTuningId ??
    getDefaultTuningId(lesson.instrument, profile?.ukuleleType);

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      initialSettings={{
        activeInstrument: user.settings.activeInstrument,
        handedness: user.settings.handedness,
        theme: user.settings.theme === "light" ? "light" : "dark",
        noMicMode: user.settings.noMicMode,
        audioLatencyOffsetMs: user.settings.audioLatencyOffsetMs,
      }}
    >
      <LessonPlayerClient
        lesson={{
          id: lesson.id,
          instrument: lesson.instrument,
          level: lesson.level,
          moduleNumber: lesson.moduleNumber,
          moduleTitle: lesson.moduleTitle,
          title: lesson.title,
          estimatedMinutes: lesson.estimatedMinutes,
          teachesChords: lesson.teachesChords,
          content: lesson.contentJson as unknown as LessonContentPayload,
        }}
        tuningId={tuningId}
        initiallyCompleted={Boolean(progress?.completed)}
      />
    </AppShell>
  );
}
