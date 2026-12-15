"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Clock } from "lucide-react";
import type { DifficultyLevel, InstrumentKey } from "@/core/tunings/presets";
import { useAppStore } from "@/store/useAppStore";

export interface CurriculumLessonItem {
  id: string;
  slug: string;
  instrument: InstrumentKey;
  level: DifficultyLevel;
  moduleNumber: number;
  moduleTitle: string;
  lessonOrder: number;
  title: string;
  estimatedMinutes: number;
  teachesChords: string[];
  completed: boolean;
}

interface LearnClientProps {
  initialInstrument: InstrumentKey;
  initialLevel: DifficultyLevel;
  lessonsByInstrument: Record<InstrumentKey, CurriculumLessonItem[]>;
}

const LEVELS: DifficultyLevel[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

export function LearnClient({
  initialInstrument,
  initialLevel,
  lessonsByInstrument,
}: LearnClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const instrument = storeHydrated ? storeInstrument : initialInstrument;

  const [selectedLevel, setSelectedLevel] = useState<DifficultyLevel>(initialLevel);

  const lessons = useMemo(
    () =>
      (lessonsByInstrument[instrument] ?? []).filter(
        (l) => l.level === selectedLevel
      ),
    [lessonsByInstrument, instrument, selectedLevel]
  );

  const modules = useMemo(() => {
    const map = new Map<
      number,
      { moduleNumber: number; moduleTitle: string; lessons: CurriculumLessonItem[] }
    >();
    for (const lesson of lessons) {
      if (!map.has(lesson.moduleNumber)) {
        map.set(lesson.moduleNumber, {
          moduleNumber: lesson.moduleNumber,
          moduleTitle: lesson.moduleTitle,
          lessons: [],
        });
      }
      map.get(lesson.moduleNumber)!.lessons.push(lesson);
    }
    return Array.from(map.values()).sort(
      (a, b) => a.moduleNumber - b.moduleNumber
    );
  }, [lessons]);

  const recommendedNext =
    lessons.find((l) => !l.completed) ?? lessons[0] ?? null;

  const pathwayLessons = useMemo(
    () =>
      (lessonsByInstrument[instrument] ?? []).filter(
        (l) => l.slug.includes("-pathway-") || l.moduleNumber >= 4
      ),
    [lessonsByInstrument, instrument]
  );

  const completedCount = lessons.filter((l) => l.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {instrument === "GUITAR" ? "Guitar" : "Ukulele"} Curriculum
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            All 3 difficulty tiers unlocked · {completedCount}/{lessons.length} completed in{" "}
            <span className="capitalize">{selectedLevel.toLowerCase()}</span>
          </p>
        </div>

        {/* Difficulty Tier Selector */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Curriculum Tier">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              role="tab"
              aria-selected={selectedLevel === lvl}
              onClick={() => setSelectedLevel(lvl)}
              className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold capitalize transition-colors ${
                selectedLevel === lvl
                  ? "border-brand-500 bg-brand-500 text-white"
                  : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-900 text-slate-600 dark:text-slate-300"
              }`}
            >
              {lvl.toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* F17 Guided Pathways Quick-Launch Strip */}
      {pathwayLessons.length > 0 && (
        <section
          data-testid="guided-pathways-section"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">
                4-Week Guided Pathways ({instrument === "GUITAR" ? "CAGED, Triads & Blues" : "Low-G, Baritone & Triads"})
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Curated intermediate pathways linking Fretboard maps, Jam Tracks, and Riff Repeater.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/fretboard?mode=caged"
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center"
              >
                CAGED Map
              </Link>
              <Link
                href="/jam"
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center"
              >
                Jam Tracks
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pathwayLessons.map((lesson) => (
              <Link
                key={lesson.id}
                href={`/learn/${instrument.toLowerCase()}/${lesson.id}`}
                data-testid={`pathway-card-${lesson.slug}`}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 hover:border-brand-500/60 p-3.5 flex items-center justify-between gap-2 min-h-[56px]"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                    {lesson.level.toLowerCase()} · {lesson.moduleTitle}
                  </div>
                  <div className="text-sm font-semibold truncate">
                    {lesson.title}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recommended Next Lesson Banner */}
      {recommendedNext && (
        <div className="rounded-2xl border border-brand-500/30 bg-gradient-to-br from-brand-500/10 to-transparent p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
              Recommended Next Lesson
            </span>
            <h2 className="text-lg font-bold">{recommendedNext.title}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Module {recommendedNext.moduleNumber}: {recommendedNext.moduleTitle} ·{" "}
              {recommendedNext.estimatedMinutes} min
            </p>
          </div>
          <Link
            href={`/learn/${instrument.toLowerCase()}/${recommendedNext.id}`}
            className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0"
          >
            <span>Start Lesson</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Modules & Lessons */}
      <div className="space-y-5">
        {modules.map((mod) => (
          <section
            key={mod.moduleNumber}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                Module {mod.moduleNumber}: {mod.moduleTitle}
              </h2>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {mod.lessons.filter((l) => l.completed).length}/{mod.lessons.length} done
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {mod.lessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/learn/${instrument.toLowerCase()}/${lesson.id}`}
                  className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 hover:border-brand-500/60 p-4 flex items-center justify-between gap-3 transition-colors min-h-[76px]"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <BookOpen className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400 shrink-0" />
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {lesson.estimatedMinutes}m
                      </span>
                      {lesson.completed && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completed
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-sm group-hover:text-brand-700 dark:group-hover:text-brand-400 transition-colors">
                      {lesson.title}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {lesson.teachesChords.map((c) => (
                        <span
                          key={c}
                          className="px-2 py-0.5 rounded bg-slate-200 dark:bg-surface-700 text-xs font-mono"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-500 dark:text-slate-400 group-hover:text-brand-700 dark:group-hover:text-brand-400 shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
