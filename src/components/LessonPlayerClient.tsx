"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Music,
  Volume2,
} from "lucide-react";
import {
  getChordVoicings,
  getVoicingSoundSpecs,
} from "@/core/chords/catalog";
import type { DifficultyLevel, InstrumentKey } from "@/core/tunings/presets";
import { playChordFrequencies } from "@/audio/sound-engine";
import { useAppStore } from "@/store/useAppStore";
import { ChordDiagram } from "./ChordDiagram";
import { VexTabSnippet } from "./VexTabSnippet";

export interface LessonContentPayload {
  summary: string;
  keyPoints?: string[];
  tabData?: {
    lines: 4 | 6;
    notes: Array<{ string: number; fret: number }>;
  };
  troubleshootingTips?: string[];
  pairedDrill?: {
    type: string;
    chords: string[];
    targetScore: number;
  };
  pathwayLinks?: Array<{
    label: string;
    href: string;
  }>;
}

interface LessonPlayerClientProps {
  lesson: {
    id: string;
    instrument: InstrumentKey;
    level: DifficultyLevel;
    moduleNumber: number;
    moduleTitle: string;
    title: string;
    estimatedMinutes: number;
    teachesChords: string[];
    content: LessonContentPayload;
  };
  tuningId: string;
  initiallyCompleted: boolean;
}

export function LessonPlayerClient({
  lesson,
  tuningId,
  initiallyCompleted,
}: LessonPlayerClientProps) {
  const handedness = useAppStore((s) => s.handedness);
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [saving, setSaving] = useState(false);
  const [unlockedMsg, setUnlockedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tipsOpen, setTipsOpen] = useState(true);

  const content: Partial<LessonContentPayload> =
    lesson.content && typeof lesson.content === "object"
      ? lesson.content
      : {};
  const teachesChords = useMemo(
    () => (Array.isArray(lesson.teachesChords) ? lesson.teachesChords : []),
    [lesson.teachesChords]
  );
  const summary = content.summary ?? "";
  const keyPoints = Array.isArray(content.keyPoints) ? content.keyPoints : [];
  const troubleshootingTips = Array.isArray(content.troubleshootingTips)
    ? content.troubleshootingTips
    : [];
  const pairedDrill = content.pairedDrill;
  const pairedDrillChords = Array.isArray(pairedDrill?.chords)
    ? pairedDrill.chords
    : [];
  const pathwayLinks = Array.isArray(content.pathwayLinks)
    ? content.pathwayLinks
    : [];
  const tabData =
    content.tabData && Array.isArray(content.tabData.notes)
      ? content.tabData
      : null;

  const chordCards = useMemo(
    () =>
      teachesChords
        .map((symbol) => ({
          symbol,
          voicing: getChordVoicings(symbol, lesson.instrument, tuningId)[0],
        }))
        .filter((item) => Boolean(item.voicing)),
    [teachesChords, lesson.instrument, tuningId]
  );

  async function handleCompleteLesson() {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}/complete`, {
        method: "POST",
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setErrorMsg(
          errBody?.error ?? "Unable to save lesson completion right now."
        );
        return;
      }
      const data = (await res.json()) as {
        unlockedChords: string[];
        playableSongsCount: number;
      };
      setCompleted(true);
      setUnlockedMsg(
        `Lesson completed! Unlocked ${data.unlockedChords.join(", ")} — ${data.playableSongsCount} playable songs available.`
      );
    } catch {
      setErrorMsg("Network error while saving lesson completion.");
    } finally {
      setSaving(false);
    }
  }

  const drillChordsParam = pairedDrillChords.join(",");

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header & Breadcrumb */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/learn"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>
              {lesson.instrument === "GUITAR" ? "Guitar" : "Ukulele"} &gt;{" "}
              <span className="capitalize">{lesson.level.toLowerCase()}</span> &gt; M
              {lesson.moduleNumber}
            </span>
          </Link>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200">
              {lesson.estimatedMinutes} min
            </span>
            {completed && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Completed
              </span>
            )}
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {lesson.title}
        </h1>
        {summary && (
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {summary}
          </p>
        )}
      </div>

      {/* Key Practice Points */}
      {keyPoints.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-2.5">
          <h2 className="font-bold text-base">Key Technique Steps</h2>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
            {keyPoints.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Interactive Chord Diagrams */}
      {chordCards.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold text-base">Chords Covered in This Lesson</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {chordCards.map(({ symbol, voicing }) => {
              const specs = getVoicingSoundSpecs(voicing);
              return (
                <div
                  key={symbol}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold">{symbol}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void playChordFrequencies(
                          specs.map((s) => s.frequencyHz),
                          { instrument: lesson.instrument, mode: "strum" }
                        )
                      }
                      className="min-h-[44px] px-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Hear</span>
                    </button>
                  </div>
                  <ChordDiagram
                    voicing={voicing}
                    leftHanded={handedness === "LEFT"}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Lazy-Loaded VexFlow TAB Snippet */}
      {tabData && tabData.notes.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold text-base">
            Interactive {tabData.lines}-Line TAB Reference
          </h2>
          <VexTabSnippet
            lines={tabData.lines}
            notes={tabData.notes}
          />
        </section>
      )}

      {/* Common Pitfalls / Troubleshooting Accordion */}
      {troubleshootingTips.length > 0 && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 overflow-hidden">
            <button
              type="button"
              aria-expanded={tipsOpen}
              onClick={() => setTipsOpen((v) => !v)}
              className="w-full min-h-[52px] px-5 py-3 flex items-center justify-between text-left font-bold text-sm"
            >
              <span>Common Pitfalls &amp; Troubleshooting Tips</span>
              {tipsOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {tipsOpen && (
              <div className="px-5 pb-4 space-y-2 text-sm text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-3">
                {troubleshootingTips.map((tip, i) => (
                  <p key={i} className="leading-relaxed">
                    • {tip}
                  </p>
                ))}
              </div>
            )}
          </section>
        )}

      {errorMsg && (
        <div
          role="alert"
          data-testid="lesson-error-banner"
          className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Completion Feedback Banner */}
      {unlockedMsg && (
        <div
          data-testid="lesson-completed-banner"
          className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3.5 text-sm text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-3"
        >
          <span>{unlockedMsg}</span>
          <Link
            href="/songs?playableOnly=true"
            className="min-h-[44px] px-4 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
          >
            <Music className="h-4 w-4" />
            <span>View Playable Songs</span>
          </Link>
        </div>
      )}

      {/* F17 Guided Pathway Links */}
      {pathwayLinks.length > 0 && (
        <section
          data-testid="lesson-pathway-links"
          className="rounded-2xl border border-brand-500/30 bg-brand-500/10 p-4 space-y-2.5"
        >
          <h2 className="text-sm font-bold text-brand-800 dark:text-brand-300">
            Pathway Companions (Fretboard · Jam Tracks · Riff Repeater)
          </h2>
          <div className="flex flex-wrap gap-2">
            {pathwayLinks.map((pl) => (
              <Link
                key={pl.href + pl.label}
                href={pl.href}
                className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-white/10 hover:bg-brand-500/10 dark:hover:bg-white/15 border border-brand-500/30 text-xs font-semibold flex items-center gap-1.5"
              >
                <span>{pl.label}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Action Bar: Paired Drill + Mark Lesson Complete */}
      <div className="flex flex-col sm:flex-row gap-3">
        {pairedDrill && pairedDrillChords.length > 0 && (
          <Link
            href={`/practice?tab=${
              pairedDrill.type === "SCALE_RUNNER" ? "scale-runner" : "omc"
            }${drillChordsParam ? `&chords=${encodeURIComponent(drillChordsParam)}` : ""}`}
            className="min-h-[48px] px-5 rounded-xl border border-brand-500 text-brand-700 dark:text-brand-400 hover:bg-brand-500/10 font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Flame className="h-4 w-4" />
            <span>
              Launch Paired Drill ({pairedDrillChords.join(" ↔ ")})
            </span>
          </Link>
        )}

        <button
          type="button"
          data-testid="mark-lesson-complete"
          disabled={saving}
          onClick={() => void handleCompleteLesson()}
          className={`flex-1 min-h-[48px] px-6 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
            completed
              ? "bg-emerald-500/20 border border-emerald-500 text-emerald-800 dark:text-emerald-300"
              : "bg-brand-500 hover:bg-brand-600 text-white"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {saving
              ? "Saving..."
              : completed
                ? "Lesson Completed (Re-Sync Chords)"
                : "Mark Lesson Complete"}
          </span>
        </button>
      </div>
    </div>
  );
}
