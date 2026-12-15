"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Mic, MicOff, Play, RotateCcw, Sparkles, Timer, Trophy, X } from "lucide-react";
import { CHORD_ROOTS } from "@/core/chords/catalog";
import { frequencyToNearestNote } from "@/core/dsp";
import { computeRemainingTimerSeconds } from "@/core/practice/routine";
import {
  SCALE_DEFINITIONS,
  buildFretboardMatrix,
  type FretCell,
  type FretboardDisplayMode,
  type ScaleId,
} from "@/core/scales/fretboard";
import {
  generateSprintQuestions,
  isSprintCellMatch,
  isSprintPitchMatch,
  type FretboardSprintCategory,
} from "@/core/scales/sprints";
import {
  TUNING_PRESETS,
  getDefaultTuningId,
  type InstrumentKey,
} from "@/core/tunings/presets";
import { playPluckedFrequency } from "@/audio/sound-engine";
import { useAppStore } from "@/store/useAppStore";
import { FullNeckFretboard } from "./FullNeckFretboard";

interface FretboardClientProps {
  initialInstrument: InstrumentKey;
  initialTuningId: string;
  hasExplicitInstrumentParam?: boolean;
  isGuest?: boolean;
}

const SPRINT_CATEGORIES: Array<{ id: FretboardSprintCategory; label: string }> = [
  { id: "NOTE_LOCATIONS", label: "Note Locations" },
  { id: "INTERVALS", label: "Intervals" },
  { id: "TRIAD_TONES", label: "Triad Tones" },
];

export function FretboardClient({
  initialInstrument,
  initialTuningId,
  hasExplicitInstrumentParam = false,
  isGuest = false,
}: FretboardClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const handedness = useAppStore((s) => s.handedness);
  const noMicMode = useAppStore((s) => s.noMicMode);
  const setStoreInstrument = useAppStore((s) => s.setActiveInstrument);

  const [instrument, setInstrument] = useState<InstrumentKey>(() =>
    isGuest && !hasExplicitInstrumentParam ? storeInstrument : initialInstrument
  );
  const [tuningId, setTuningId] = useState<string>(() => {
    const resolved =
      isGuest && !hasExplicitInstrumentParam ? storeInstrument : initialInstrument;
    return resolved === initialInstrument
      ? initialTuningId
      : getDefaultTuningId(resolved);
  });
  const [mode, setMode] = useState<"explorer" | "sprint">("explorer");
  const [root, setRoot] = useState<string>("C");
  const [scaleId, setScaleId] = useState<ScaleId>("minor pentatonic");
  const [displayMode, setDisplayMode] = useState<FretboardDisplayMode>("notes");
  const [capo, setCapo] = useState<number>(0);
  const [lastPlayed, setLastPlayed] = useState<FretCell | null>(null);

  // "No Guitar?" Note-Finding Sprint State (F10)
  const [sprintCategory, setSprintCategory] =
    useState<FretboardSprintCategory>("NOTE_LOCATIONS");
  const [sprintRunning, setSprintRunning] = useState(false);
  const [sprintSecondsLeft, setSprintSecondsLeft] = useState(60);
  const [sprintQuestionIdx, setSprintQuestionIdx] = useState(0);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintAttempts, setSprintAttempts] = useState(0);
  const [sprintFeedback, setSprintFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [sprintBest, setSprintBest] = useState<number | null>(null);
  const [sprintSavedMsg, setSprintSavedMsg] = useState<string | null>(null);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [sprintMicActive, setSprintMicActive] = useState(false);
  const [sprintMicError, setSprintMicError] = useState<string | null>(null);

  const sprintEndTimeMsRef = useRef<number | null>(null);
  const sprintDoneRef = useRef(false);
  const sprintScoreRef = useRef(0);
  sprintScoreRef.current = sprintScore;
  const sprintAttemptsRef = useRef(0);
  sprintAttemptsRef.current = sprintAttempts;

  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micWorkletRef = useRef<AudioWorkletNode | null>(null);
  const micSeqRef = useRef(0);
  const isMountedRef = useRef(true);
  const lastMicHitMsRef = useRef(0);

  useEffect(() => {
    if (isGuest && hasExplicitInstrumentParam) {
      setStoreInstrument(initialInstrument);
    }
  }, [isGuest, hasExplicitInstrumentParam, initialInstrument, setStoreInstrument]);

  useEffect(() => {
    if (!isGuest && storeHydrated && storeInstrument !== instrument) {
      setInstrument(storeInstrument);
      setTuningId(getDefaultTuningId(storeInstrument));
    }
  }, [isGuest, storeHydrated, storeInstrument, instrument]);

  const stopSprintMic = useCallback(() => {
    micSeqRef.current += 1;
    micWorkletRef.current?.port.close();
    micWorkletRef.current?.disconnect();
    micWorkletRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (micCtxRef.current) {
      void micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    if (isMountedRef.current) {
      setSprintMicActive(false);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSprintMic();
    };
  }, [stopSprintMic]);

  const presets = useMemo(
    () => TUNING_PRESETS.filter((p) => p.instrument === instrument),
    [instrument]
  );

  const matrix = useMemo(
    () =>
      buildFretboardMatrix({
        instrument,
        tuningId,
        root,
        scaleId: mode === "sprint" ? "chromatic" : scaleId,
        capo: mode === "sprint" ? 0 : capo,
        fretCount: 15,
      }),
    [instrument, tuningId, root, scaleId, capo, mode]
  );

  const sprintQuestions = useMemo(
    () =>
      generateSprintQuestions({
        category: sprintCategory,
        count: 30,
        stringCount: instrument === "GUITAR" ? 6 : 4,
        seedOffset: sprintBest ?? 0,
      }),
    [sprintCategory, instrument, sprintBest]
  );

  const currentQuestion =
    sprintQuestions[sprintQuestionIdx % sprintQuestions.length];
  const currentQuestionRef = useRef(currentQuestion);
  currentQuestionRef.current = currentQuestion;

  const [sprintSaveError, setSprintSaveError] = useState<string | null>(null);
  const [sprintSaving, setSprintSaving] = useState(false);

  // Fetch saved best score for sprint category
  useEffect(() => {
    if (isGuest) return;
    let active = true;
    fetch(
      `/api/drills/records?instrument=${instrument}&drillType=FRETBOARD_SPRINT&targetKey=${sprintCategory}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && typeof data?.personalBest === "number") {
          setSprintBest(data.personalBest);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isGuest, instrument, sprintCategory]);

  useEffect(() => {
    if (!showGuestModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGuestModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuestModal]);

  const finishSprint = useCallback(
    async (scoreVal: number, attemptVal: number) => {
      if (sprintDoneRef.current || sprintSaving) return;
      sprintDoneRef.current = true;
      setSprintRunning(false);
      stopSprintMic();
      const accuracyPct =
        attemptVal > 0 ? Math.round((scoreVal / attemptVal) * 100) : 100;

      if (isGuest) {
        setSprintSavedMsg(
          `Sprint complete: ${scoreVal} hits (${accuracyPct}% accuracy). Sign up free to save high scores!`
        );
        return;
      }

      setSprintSaving(true);
      setSprintSaveError(null);
      try {
        const res = await fetch("/api/drills/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instrument,
            drillType: "FRETBOARD_SPRINT",
            targetKey: sprintCategory,
            score: scoreVal,
            accuracyPct,
          }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          setSprintSaveError(
            errBody?.error ?? "Unable to save sprint score right now."
          );
          return;
        }
        const data = (await res.json()) as { personalBest: number };
        setSprintBest(data.personalBest);
        setSprintSavedMsg(
          `Saved Sprint Score: ${scoreVal} hits (${accuracyPct}% accuracy) · Best: ${data.personalBest}`
        );
      } catch {
        setSprintSaveError("Network error while saving sprint score.");
      } finally {
        setSprintSaving(false);
      }
    },
    [isGuest, instrument, sprintCategory, stopSprintMic, sprintSaving]
  );

  useEffect(() => {
    if (!sprintRunning) return;
    if (sprintEndTimeMsRef.current === null) {
      sprintEndTimeMsRef.current = Date.now() + 60_000;
    }
    const id = setInterval(() => {
      const remaining = computeRemainingTimerSeconds(
        sprintEndTimeMsRef.current ?? Date.now(),
        Date.now()
      );
      setSprintSecondsLeft(remaining);
      if (remaining <= 0 && !sprintDoneRef.current) {
        clearInterval(id);
        void finishSprint(sprintScoreRef.current, sprintAttemptsRef.current);
      }
    }, 250);
    return () => clearInterval(id);
  }, [sprintRunning, finishSprint]);

  function startSprint() {
    setSprintSavedMsg(null);
    setSprintSaveError(null);
    setSprintFeedback(null);
    setSprintScore(0);
    sprintScoreRef.current = 0;
    setSprintAttempts(0);
    sprintAttemptsRef.current = 0;
    setSprintQuestionIdx(0);
    setSprintSecondsLeft(60);
    sprintEndTimeMsRef.current = Date.now() + 60_000;
    sprintDoneRef.current = false;
    setSprintRunning(true);
  }

  async function toggleSprintMic() {
    setSprintMicError(null);
    if (sprintMicActive) {
      stopSprintMic();
      return;
    }
    if (noMicMode) {
      setSprintMicError("No-Mic Mode is enabled in Settings. Disable it to verify sprint notes via microphone.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setSprintMicError("Microphone capture is unavailable in this browser. Tap fretboard dots directly instead.");
      return;
    }

    const seq = ++micSeqRef.current;
    const isStale = () => !isMountedRef.current || micSeqRef.current !== seq;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (isStale()) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      if (isStale()) {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
        return;
      }
      await ctx.audioWorklet.addModule("/worklets/pitch-processor.js");
      if (isStale()) {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
        return;
      }
      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 60;
      const worklet = new AudioWorkletNode(ctx, "firstfret-pitch-processor", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
      const silent = ctx.createGain();
      silent.gain.value = 0;
      src.connect(hp);
      hp.connect(worklet);
      worklet.connect(silent);
      silent.connect(ctx.destination);

      worklet.port.onmessage = (ev) => {
        if (isStale() || ev.data?.type !== "pitch") return;
        const now = performance.now();
        if (now - lastMicHitMsRef.current < 700) return;
        const detected = frequencyToNearestNote(ev.data.frequencyHz);
        if (Math.abs(detected.cents) > 35) return;
        const q = currentQuestionRef.current;
        if (isSprintPitchMatch(detected.note, q)) {
          lastMicHitMsRef.current = now;
          setSprintAttempts((a) => {
            const next = a + 1;
            sprintAttemptsRef.current = next;
            return next;
          });
          setSprintScore((s) => {
            const next = s + 1;
            sprintScoreRef.current = next;
            return next;
          });
          setSprintFeedback({
            ok: true,
            message: `Mic verified ${detected.noteName}! Next prompt...`,
          });
          setSprintQuestionIdx((idx) => idx + 1);
        }
      };

      micStreamRef.current = stream;
      micCtxRef.current = ctx;
      micWorkletRef.current = worklet;
      setSprintMicActive(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) void ctx.close().catch(() => {});
      if (!isStale()) {
        stopSprintMic();
        setSprintMicError("Microphone access was denied or no input device was found. Tap fretboard dots directly or allow mic access in browser settings.");
      }
    }
  }

  function handleFretClick(cell: FretCell) {
    setLastPlayed(cell);
    void playPluckedFrequency(cell.frequencyHz, { instrument, durationSec: 1.2 });

    if (mode !== "sprint" || !sprintRunning) return;

    const nextAttempts = sprintAttempts + 1;
    setSprintAttempts(nextAttempts);
    sprintAttemptsRef.current = nextAttempts;

    if (isSprintCellMatch(cell, currentQuestion, 12)) {
      const nextScore = sprintScore + 1;
      setSprintScore(nextScore);
      sprintScoreRef.current = nextScore;
      setSprintFeedback({
        ok: true,
        message: `Hit! ${cell.fullNote} on String ${cell.stringNumber}, Fret ${cell.fret}`,
      });
      setSprintQuestionIdx((idx) => idx + 1);
    } else {
      setSprintFeedback({
        ok: false,
        message: `That was ${cell.noteName} (String ${cell.stringNumber} Fret ${cell.fret}). Aim for ${currentQuestion.targetNoteName}!`,
      });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {mode === "sprint"
              ? "Fretboard Note Sprint"
              : "Interactive Scale & Fretboard"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {mode === "sprint" ? (
              "No Guitar? Practice finding notes, intervals & triad tones anywhere on your phone or laptop."
            ) : (
              <>
                Sounding Key:{" "}
                <strong className="text-brand-700 dark:text-brand-400">
                  {matrix.soundingRoot}{" "}
                  {SCALE_DEFINITIONS.find((s) => s.id === scaleId)?.label}
                </strong>{" "}
                ({matrix.scaleNotes.join(" · ")})
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Fretboard Mode"
            className="flex rounded-xl bg-slate-200 dark:bg-surface-800 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "explorer"}
              data-testid="fretboard-mode-explore"
              onClick={() => {
                setMode("explorer");
                setSprintRunning(false);
                stopSprintMic();
              }}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold ${
                mode === "explorer"
                  ? "bg-brand-500 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Scale Explorer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "sprint"}
              data-testid="fretboard-sprint-tab"
              onClick={() => setMode("sprint")}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold ${
                mode === "sprint"
                  ? "bg-brand-500 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              No Guitar? Sprint
            </button>
          </div>

          {isGuest && (
            <div className="flex rounded-xl bg-slate-200 dark:bg-surface-800 p-1">
              {(["GUITAR", "UKULELE"] as InstrumentKey[]).map((inst) => (
                <button
                  key={inst}
                  type="button"
                  onClick={() => {
                    setInstrument(inst);
                    setTuningId(getDefaultTuningId(inst));
                    setStoreInstrument(inst);
                  }}
                  className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold transition-colors ${
                    instrument === inst
                      ? "bg-brand-500 text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {inst === "GUITAR" ? "Guitar" : "Ukulele"}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {mode === "explorer" ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              id="fretboard-tuning"
              name="fretboardTuning"
              aria-label="Scale Tuning"
              value={tuningId}
              onChange={(e) => setTuningId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              id="fretboard-root"
              name="fretboardRoot"
              aria-label="Scale Root"
              value={root}
              onChange={(e) => setRoot(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
            >
              {CHORD_ROOTS.map((r) => (
                <option key={r} value={r}>
                  Root: {r}
                </option>
              ))}
            </select>

            <select
              id="fretboard-scale"
              name="fretboardScale"
              aria-label="Scale Type"
              value={scaleId}
              onChange={(e) => setScaleId(e.target.value as ScaleId)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
            >
              {SCALE_DEFINITIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-3 px-2">
              <label
                htmlFor="capo-slider"
                className="text-xs font-medium whitespace-nowrap"
              >
                Capo: {capo === 0 ? "None" : `Fret ${capo}`}
              </label>
              <input
                id="capo-slider"
                name="capoFret"
                type="range"
                min={0}
                max={9}
                value={capo}
                aria-label="Capo Fret"
                onChange={(e) => setCapo(Number(e.target.value))}
                className="w-full accent-brand-500 min-h-[44px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Display Mode">
              {(
                [
                  { id: "notes", label: "Note Names" },
                  { id: "degrees", label: "Scale Degrees" },
                  { id: "caged", label: "CAGED Zones" },
                ] as { id: FretboardDisplayMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDisplayMode(m.id)}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold ${
                    displayMode === m.id
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {lastPlayed && (
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Last tapped:{" "}
                <strong className="text-slate-900 dark:text-white">{lastPlayed.fullNote}</strong> (
                {lastPlayed.frequencyHz.toFixed(1)} Hz)
              </div>
            )}
          </div>
        </div>
      ) : (
        /* F10: "No Guitar?" 60-Second Fretboard Note-Finding Sprint */
        <div
          data-testid="fretboard-sprint-panel"
          className="rounded-2xl border border-brand-500/35 bg-white dark:bg-surface-900 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {SPRINT_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSprintCategory(c.id);
                    setSprintQuestionIdx(0);
                    setSprintFeedback(null);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ${
                    sprintCategory === c.id
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 font-extrabold tabular-nums">
                <Timer className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                <span data-testid="sprint-timer">
                  {Math.floor(Math.max(0, Math.floor(sprintSecondsLeft)) / 60)}:{String(Math.max(0, Math.floor(sprintSecondsLeft)) % 60).padStart(2, "0")}
                </span>
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                Score: <span data-testid="sprint-score">{sprintScore}</span>
              </span>
              {sprintBest !== null && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                  <Trophy className="h-3.5 w-3.5" />
                  Best: {sprintBest}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                {sprintRunning
                  ? `Prompt #${sprintQuestionIdx + 1}`
                  : "Touch Mode Ready (Frets 0–12)"}
              </div>
              <div
                data-testid="sprint-prompt"
                data-target-note={currentQuestion.targetNoteName}
                className="text-lg font-bold"
              >
                {currentQuestion.prompt}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">{currentQuestion.helperText}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="sprint-start-btn"
                onClick={startSprint}
                className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                {sprintRunning ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    <span>Restart 60s</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>Start 60s Sprint</span>
                  </>
                )}
              </button>

              {sprintRunning && (
                <button
                  type="button"
                  data-testid="sprint-save-btn"
                  disabled={sprintSaving}
                  onClick={() =>
                    void finishSprint(sprintScoreRef.current, sprintAttemptsRef.current)
                  }
                  className="min-h-[44px] px-4 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-xs font-semibold disabled:opacity-50"
                >
                  {sprintSaving ? "Saving..." : "End & Save"}
                </button>
              )}

              {!noMicMode && sprintRunning && (
                <button
                  type="button"
                  onClick={() => void toggleSprintMic()}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    sprintMicActive
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {sprintMicActive ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                  <span>{sprintMicActive ? "Mic On" : "Use Mic"}</span>
                </button>
              )}
            </div>
          </div>

          {sprintMicError && (
            <div
              role="alert"
              data-testid="sprint-mic-error"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
            >
              {sprintMicError}
            </div>
          )}

          {sprintFeedback && (
            <div
              data-testid="sprint-feedback"
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                sprintFeedback.ok
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-200"
              }`}
            >
              {sprintFeedback.message}
            </div>
          )}

          {sprintSaveError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {sprintSaveError}
            </div>
          )}

          {sprintSavedMsg && (
            <div
              data-testid="sprint-saved-banner"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex flex-wrap items-center justify-between gap-2"
            >
              <span>{sprintSavedMsg}</span>
              {isGuest && (
                <button
                  type="button"
                  onClick={() => setShowGuestModal(true)}
                  className="min-h-[44px] px-3 rounded-lg bg-brand-500 text-white text-xs font-semibold"
                >
                  Create Free Account
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <FullNeckFretboard
        matrix={matrix}
        displayMode={mode === "sprint" ? "notes" : displayMode}
        leftHanded={handedness === "LEFT"}
        hideLabels={mode === "sprint"}
        highlightedCell={
          lastPlayed
            ? { stringNumber: lastPlayed.stringNumber, fret: lastPlayed.fret }
            : null
        }
        onFretClick={handleFretClick}
      />

      {showGuestModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save Sprint Scores"
          onClick={() => setShowGuestModal(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-brand-700 dark:text-brand-400 font-semibold">
                <Sparkles className="h-5 w-5" />
                Save Your Fretboard Scores
              </span>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowGuestModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-surface-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Create a free account to save sprint high scores and track progress — 100% free forever.
            </p>
            <div className="flex gap-2.5">
              <Link
                href="/signup"
                className="flex-1 min-h-[44px] rounded-xl bg-brand-500 text-white text-sm font-semibold flex items-center justify-center"
              >
                Sign Up Free
              </Link>
              <Link
                href="/login"
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium flex items-center justify-center"
              >
                Log In
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
