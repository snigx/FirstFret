"use client";

import React, { useMemo } from "react";
import { Anchor, ArrowRight, MoveHorizontal } from "lucide-react";
import { analyzeChordTransition } from "@/core/chords/transitions";
import type { InstrumentKey } from "@/core/tunings/presets";
import { ChordDiagram } from "./ChordDiagram";

interface ChordTransitionCardProps {
  fromChord: string;
  toChord: string;
  instrument: InstrumentKey;
  tuningId: string;
  leftHanded?: boolean;
  showMiniDiagrams?: boolean;
}

export function ChordTransitionCard({
  fromChord,
  toChord,
  instrument,
  tuningId,
  leftHanded = false,
  showMiniDiagrams = false,
}: ChordTransitionCardProps) {
  const analysis = useMemo(
    () => analyzeChordTransition(fromChord, toChord, instrument, tuningId),
    [fromChord, toChord, instrument, tuningId]
  );

  return (
    <div
      data-testid="chord-transition-card"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-700 dark:text-brand-400">
            {fromChord}
          </span>
          <ArrowRight className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          <span className="px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-700 dark:text-brand-400">
            {toChord}
          </span>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Transition Finger Guide
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {analysis.anchorFingers.length > 0 ? (
            analysis.anchorFingers.map((anchor) => (
              <span
                key={`anchor-${anchor.stringNumber}-${anchor.fret}`}
                data-testid="anchor-finger-badge"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border-2 border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
              >
                <Anchor className="h-3.5 w-3.5" />
                <span>
                  Anchor: {anchor.fingerLabel} ({anchor.finger}) · {anchor.stringName} fret{" "}
                  {anchor.fret}
                </span>
              </span>
            ))
          ) : analysis.guideFingers.length > 0 ? (
            analysis.guideFingers.map((guide) => (
              <span
                key={`guide-${guide.stringNumber}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-sky-500/50 bg-sky-500/15 text-sky-800 dark:text-sky-300 text-xs font-semibold"
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
                <span>
                  Slide {guide.fingerLabel}: {guide.stringName} {guide.fromFret}→{guide.toFret}
                </span>
              </span>
            ))
          ) : (
            <span className="inline-flex items-center px-3 py-1 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-surface-800 text-slate-700 dark:text-slate-300 text-xs font-medium">
              Full Shape Reset · Bass Finger First
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400">{analysis.tip}</p>

      {showMiniDiagrams && analysis.fromVoicing && analysis.toVoicing && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-950/60 p-3">
            <div className="text-center text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              From: {fromChord} ({analysis.fromVoicing.frets.map((f) => (f < 0 ? "X" : f)).join(" ")})
            </div>
            <ChordDiagram
              voicing={analysis.fromVoicing}
              leftHanded={leftHanded}
              className="max-w-[150px]"
            />
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-950/60 p-3">
            <div className="text-center text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              To: {toChord} ({analysis.toVoicing.frets.map((f) => (f < 0 ? "X" : f)).join(" ")})
            </div>
            <ChordDiagram
              voicing={analysis.toVoicing}
              leftHanded={leftHanded}
              className="max-w-[150px]"
            />
          </div>
        </div>
      )}

      {analysis.placementOrder.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {analysis.placementOrder.map((step) => (
            <span
              key={`${step.order}-${step.stringNumber}`}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                step.action === "keep"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                  : step.action === "slide"
                    ? "border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300"
                    : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-surface-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              {step.order}. {step.action === "keep" ? "Anchor" : step.action === "slide" ? "Slide" : "Place"}{" "}
              {step.fingerLabel} ({step.stringName} {step.fret})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
