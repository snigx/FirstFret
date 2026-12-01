import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { LearnClient, type CurriculumLessonItem } from "@/components/LearnClient";

export default async function LearnPage() {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (!user.settings?.onboardingCompleted) {
    redirect("/onboarding");
  }

  const activeInstrument = user.settings.activeInstrument;
  const guitarProfile = user.instrumentProfiles.find(
    (p) => p.instrument === "GUITAR"
  );
  const ukeProfile = user.instrumentProfiles.find(
    (p) => p.instrument === "UKULELE"
  );

  const [allLessons, guitarProgress, ukeProgress] = await Promise.all([
    prisma.lesson.findMany({
      orderBy: [{ level: "asc" }, { moduleNumber: "asc" }, { lessonOrder: "asc" }],
    }),
    guitarProfile
      ? prisma.userLessonProgress.findMany({
          where: { profileId: guitarProfile.id, completed: true },
        })
      : Promise.resolve([]),
    ukeProfile
      ? prisma.userLessonProgress.findMany({
          where: { profileId: ukeProfile.id, completed: true },
        })
      : Promise.resolve([]),
  ]);

  const guitarDone = new Set(guitarProgress.map((p) => p.lessonId));
  const ukeDone = new Set(ukeProgress.map((p) => p.lessonId));

  const mapLesson = (
    l: (typeof allLessons)[number],
    doneSet: Set<string>
  ): CurriculumLessonItem => ({
    id: l.id,
    slug: l.slug,
    instrument: l.instrument,
    level: l.level,
    moduleNumber: l.moduleNumber,
    moduleTitle: l.moduleTitle,
    lessonOrder: l.lessonOrder,
    title: l.title,
    estimatedMinutes: l.estimatedMinutes,
    teachesChords: l.teachesChords,
    completed: doneSet.has(l.id),
  });

  const lessonsByInstrument: Record<"GUITAR" | "UKULELE", CurriculumLessonItem[]> = {
    GUITAR: allLessons
      .filter((l) => l.instrument === "GUITAR")
      .map((l) => mapLesson(l, guitarDone)),
    UKULELE: allLessons
      .filter((l) => l.instrument === "UKULELE")
      .map((l) => mapLesson(l, ukeDone)),
  };

  const activeProfile =
    activeInstrument === "GUITAR" ? guitarProfile : ukeProfile;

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
      }}
    >
      <LearnClient
        initialInstrument={activeInstrument}
        initialLevel={activeProfile?.level ?? "BEGINNER"}
        lessonsByInstrument={lessonsByInstrument}
      />
    </AppShell>
  );
}
