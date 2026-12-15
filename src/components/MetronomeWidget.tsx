"use client";

import React, { useEffect, useRef } from "react";
import { Drum, Minus, Pause, Play, Plus, X } from "lucide-react";
import {
  GROOVE_LABELS,
  type GrooveId,
  type Subdivision,
  type TimeSignature,
} from "@/core/metronome";
import { useMetronomeStore } from "@/store/useMetronomeStore";

const TIME_SIGNATURES: TimeSignature[] = ["4/4", "3/4", "6/8", "2/4"];
const SUBDIVISIONS: { id: Subdivision; label: string }[] = [
  { id: "quarter", label: "1/4" },
  { id: "eighth", label: "1/8" },
  { id: "triplet", label: "Triplet" },
  { id: "sixteenth", label: "1/16" },
];

export function MetronomePanel({ compact = false }: { compact?: boolean }) {
  const {
    isPlaying,
    bpm,
    timeSignature,
    subdivision,
    groove,
    currentBeat,
    beatsPerBar,
    setBpm,
    stepBpm,
    setTimeSignature,
    setSubdivision,
    setGroove,
    tapTempo,
    togglePlay,
  } = useMetronomeStore();

  return (
    <div className="space-y-4">
      {/* Visual Beat LEDs + BPM & Play Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2" aria-label="Beat indicators">
          {Array.from({ length: beatsPerBar }).map((_, idx) => {
            const isActive = isPlaying && currentBeat === idx;
            const isDownbeat = idx === 0;
            return (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full transition-transform ${
                  isActive
                    ? isDownbeat
                      ? "bg-brand-500 scale-125 shadow-[0_0_10px_rgba(249,115,22,0.8)]"
                      : "bg-emerald-400 scale-115"
                    : "bg-slate-300 dark:bg-surface-700"
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => stepBpm(-5)}
            aria-label="Decrease BPM by 5"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            <Minus className="h-4 w-4" />
          </button>
          <div className="min-w-[74px] text-center">
            <div className="text-xl font-bold tabular-nums">{bpm}</div>
            <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              BPM
            </div>
          </div>
          <button
            type="button"
            onClick={() => stepBpm(5)}
            aria-label="Increase BPM by 5"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <input
        id="metronome-bpm-slider"
        name="metronomeBpm"
        type="range"
        aria-label="Metronome BPM"
        min={40}
        max={220}
        value={bpm}
        onChange={(e) => setBpm(Number(e.target.value))}
        className="w-full accent-brand-500 min-h-[44px] cursor-pointer"
      />

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => void togglePlay()}
          className={`min-h-[44px] px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
            isPlaying
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-brand-500 hover:bg-brand-600 text-white"
          }`}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{isPlaying ? "Stop" : "Start"}</span>
        </button>

        <button
          type="button"
          onClick={tapTempo}
          className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-sm font-semibold"
        >
          Tap Tempo
        </button>
      </div>

      {!compact && (
        <>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Time Signature
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_SIGNATURES.map((sig) => (
                <button
                  key={sig}
                  type="button"
                  onClick={() => setTimeSignature(sig)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                    timeSignature === sig
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {sig}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Subdivision
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {SUBDIVISIONS.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSubdivision(sub.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                    subdivision === sub.id
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="metronome-groove"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Backing Drum Groove
            </label>
            <select
              id="metronome-groove"
              name="metronomeGroove"
              value={groove}
              onChange={(e) => setGroove(e.target.value as GrooveId)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
            >
              {(Object.keys(GROOVE_LABELS) as GrooveId[]).map((id) => (
                <option key={id} value={id}>
                  {GROOVE_LABELS[id]}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
    </div>
  );
}

export function MetronomeDock() {
  const { isPlaying, bpm, isDrawerOpen, toggleDrawer, setDrawerOpen } =
    useMetronomeStore();
  const dockContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        dockContainerRef.current &&
        !dockContainerRef.current.contains(e.target as Node)
      ) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [isDrawerOpen, setDrawerOpen]);

  return (
    <div ref={dockContainerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={toggleDrawer}
        aria-label="Toggle Metronome"
        aria-expanded={isDrawerOpen}
        data-testid="metronome-dock-toggle"
        className={`min-h-[44px] px-3.5 rounded-full shadow-sm border flex items-center gap-2 text-xs font-semibold transition-colors ${
          isPlaying
            ? "bg-brand-500 border-brand-400 text-white"
            : "bg-white dark:bg-surface-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-brand-500"
        }`}
      >
        <Drum className="h-4 w-4" />
        <span>{isPlaying ? `${bpm} BPM` : "Metronome"}</span>
      </button>

      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Precision Metronome"
          className="fixed top-[68px] xl:top-16 right-3 sm:right-6 z-50 w-[min(360px,calc(100vw-1.5rem))] max-h-[calc(100vh-84px)] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 shadow-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Drum className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <span>Precision Metronome</span>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close Metronome"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-surface-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <MetronomePanel />
        </div>
      )}
    </div>
  );
}
