"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import {
  computeRiffRepeaterMasteryRatio,
  createRiffRepeaterState,
  parseChordPro,
  recordRiffLoopPass,
  simplifyChordProDocument,
  transposeChordProDocument,
  type ChordSimplificationMode,
  type RiffRepeaterState,
} from "@/core/chordpro";
import {
  advanceSongPlaybackTick,
  createSongPlaybackState,
  getNextBarNumber,
  resumeSongPlaybackFromPracticePause,
  type SongPlaybackState,
} from "@/core/chordpro/playback";
import {
  getChordVoicings,
  getVoicingSoundSpecs,
} from "@/core/chords/catalog";
import { getTimeSignatureSpec, type TimeSignature } from "@/core/metronome";
import type { InstrumentKey } from "@/core/tunings/presets";
import { MetronomeEngine } from "@/audio/metronome-engine";
import { registerAudioStopper, stopOtherAudio } from "@/audio/audio-coordinator";
import { playChordFrequencies } from "@/audio/sound-engine";
import { useAppStore } from "@/store/useAppStore";
import { ChordDiagram } from "./ChordDiagram";

interface SongPlayerClientProps {
  song: {
    id: string;
    title: string;
    artist: string;
    instrument: InstrumentKey;
    bpm: number;
    timeSignature: string;
    tuningId: string;
    capo: number;
    strummingPattern: string;
    chordProContent: string;
  };
}

interface StrumToken {
  label: string;
  kind: "down" | "up" | "chuck" | "rest";
}

function parseStrumPattern(pattern: string): StrumToken[] {
  const parts = pattern.split(/[-\s]+/).filter(Boolean);
  return parts.map((p) => {
    const up = p.toUpperCase();
    if (up === "D" || up === "DOWN") return { label: "↓", kind: "down" };
    if (up === "U" || up === "UP") return { label: "↑", kind: "up" };
    if (up.includes("CHUCK") || up === "X") return { label: "×", kind: "chuck" };
    return { label: "—", kind: "rest" };
  });
}

export function SongPlayerClient({ song }: SongPlayerClientProps) {
  const handedness = useAppStore((s) => s.handedness);
  const audioLatencyOffsetMs = useAppStore((s) => s.audioLatencyOffsetMs);
  const isLeftHanded = handedness === "LEFT";

  const [hydrated, setHydrated] = useState(false);
  const [playMode, setPlayMode] = useState<"play-along" | "practice">(
    "play-along"
  );
  const [tempoPct, setTempoPct] = useState(100);
  const [transposeSemitones, setTransposeSemitones] = useState(0);
  const [simplificationMode, setSimplificationMode] =
    useState<ChordSimplificationMode>("full");
  const [isPlaying, setIsPlaying] = useState(false);

  // A-B Looper state (1-based bar numbers)
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStartBar, setLoopStartBar] = useState(1);
  const [loopEndBar, setLoopEndBar] = useState(4);

  // Live playback cursor state
  const [activeBarNumber, setActiveBarNumber] = useState(1);
  const [activeBeatInBar, setActiveBeatInBar] = useState(0);
  const [isCountingIn, setIsCountingIn] = useState(false);
  const [countInBeat, setCountInBeat] = useState(0);
  const [loopIterations, setLoopIterations] = useState(0);
  const [waitingForBarAdvance, setWaitingForBarAdvance] = useState(false);
  const [riffState, setRiffState] = useState<RiffRepeaterState>(() =>
    createRiffRepeaterState({}, false)
  );
  const riffStateRef = useRef(riffState);
  riffStateRef.current = riffState;

  useEffect(() => {
    setHydrated(true);
  }, []);

  const baseDoc = useMemo(
    () => parseChordPro(song.chordProContent),
    [song.chordProContent]
  );

  const transposedDoc = useMemo(
    () => transposeChordProDocument(baseDoc, transposeSemitones),
    [baseDoc, transposeSemitones]
  );

  const { document: doc, substitutions } = useMemo(
    () => simplifyChordProDocument(transposedDoc, song.instrument, simplificationMode),
    [transposedDoc, song.instrument, simplificationMode]
  );

  const safeBars = useMemo(
    () => (Array.isArray(doc.bars) ? doc.bars : []),
    [doc.bars]
  );
  const safeSections = useMemo(
    () => (Array.isArray(doc.sections) ? doc.sections : []),
    [doc.sections]
  );
  const totalBars = Math.max(1, safeBars.length);
  const clampedLoopEnd = Math.min(totalBars, Math.max(loopStartBar, loopEndBar));

  const timeSig: TimeSignature =
    song.timeSignature === "3/4" ||
    song.timeSignature === "6/8" ||
    song.timeSignature === "2/4"
      ? song.timeSignature
      : "4/4";
  const { beatsPerBar } = getTimeSignatureSpec(timeSig);
  const effectiveBpm = Math.max(
    30,
    Math.min(220, Math.round((song.bpm * tempoPct) / 100))
  );

  const strumTokens = useMemo(
    () => parseStrumPattern(song.strummingPattern),
    [song.strummingPattern]
  );

  const engineRef = useRef<MetronomeEngine | null>(null);

  const getDedicatedEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new MetronomeEngine();
    }
    return engineRef.current;
  }, []);

  // Playback cursor refs driven deterministically by MetronomeEngine ticks
  const playRef = useRef<{
    state: SongPlaybackState;
    loopEnabled: boolean;
    loopStart: number;
    loopEnd: number;
    totalBars: number;
    beatsPerBar: number;
    practiceMode: boolean;
  }>({
    state: createSongPlaybackState({ startBar: 1, withCountIn: true }),
    loopEnabled: false,
    loopStart: 1,
    loopEnd: 4,
    totalBars: 1,
    beatsPerBar: 4,
    practiceMode: false,
  });

  playRef.current.loopEnabled = loopEnabled;
  playRef.current.loopStart = loopStartBar;
  playRef.current.loopEnd = clampedLoopEnd;
  playRef.current.totalBars = totalBars;
  playRef.current.beatsPerBar = beatsPerBar;
  playRef.current.practiceMode = playMode === "practice";

  const stopPlayback = useCallback(() => {
    engineRef.current?.stop();
    setIsPlaying(false);
    setIsCountingIn(false);
    setCountInBeat(0);
  }, []);

  useEffect(() => {
    const unregister = registerAudioStopper("song-player", stopPlayback);
    return () => {
      unregister();
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, [stopPlayback]);

  const syncUiFromPlaybackState = useCallback((st: SongPlaybackState) => {
    setWaitingForBarAdvance(st.waitingForBarAdvance);
    setIsCountingIn(st.phase === "count-in" && !st.waitingForBarAdvance);
    setCountInBeat(st.countInBeat);
    setActiveBarNumber(st.barNumber);
    setActiveBeatInBar(Math.max(0, st.beatIndex));
    setLoopIterations(st.loopIterations);
  }, []);

  const runEngineFromCurrentState = useCallback(async () => {
    // Pause global Metronome Dock and other page players so Web Audio schedulers never collide
    stopOtherAudio("song-player");

    const engine = getDedicatedEngine();
    engine.setVisualCallback((ev) => {
      if (ev.subIndex !== 0) return;
      const ctxRef = playRef.current;
      const nextState = advanceSongPlaybackTick(ctxRef.state, {
        beatsPerBar: ctxRef.beatsPerBar,
        totalBars: ctxRef.totalBars,
        loopEnabled: ctxRef.loopEnabled,
        loopStartBar: ctxRef.loopStart,
        loopEndBar: ctxRef.loopEnd,
        practiceMode: ctxRef.practiceMode,
      });
      ctxRef.state = nextState;

      if (nextState.waitingForBarAdvance) {
        engine.stop();
        setIsPlaying(false);
        syncUiFromPlaybackState(nextState);
        return;
      }

      syncUiFromPlaybackState(nextState);
    });

    await engine.start({
      bpm: effectiveBpm,
      timeSignature: timeSig,
      subdivision: "quarter",
      groove: song.instrument === "UKULELE" ? "island" : "folk",
      visualOffsetMs: audioLatencyOffsetMs,
    });
    setIsPlaying(true);
  }, [
    audioLatencyOffsetMs,
    effectiveBpm,
    getDedicatedEngine,
    song.instrument,
    syncUiFromPlaybackState,
    timeSig,
  ]);

  const continueNextBar = useCallback(async () => {
    playRef.current.state = resumeSongPlaybackFromPracticePause(
      playRef.current.state
    );
    syncUiFromPlaybackState(playRef.current.state);
    await runEngineFromCurrentState();
  }, [runEngineFromCurrentState, syncUiFromPlaybackState]);

  const startPlayback = useCallback(async () => {
    if (waitingForBarAdvance) {
      await continueNextBar();
      return;
    }

    const startBar = playRef.current.loopEnabled
      ? playRef.current.loopStart
      : activeBarNumber;

    const initialState = createSongPlaybackState({
      startBar,
      withCountIn: true,
    });
    playRef.current.state = initialState;
    syncUiFromPlaybackState(initialState);

    await runEngineFromCurrentState();

    // Log song play progress in background
    void fetch(`/api/songs/${song.id}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tempoPct, incrementPlay: true }),
    }).catch(() => {});
  }, [
    activeBarNumber,
    continueNextBar,
    runEngineFromCurrentState,
    song.id,
    syncUiFromPlaybackState,
    tempoPct,
    waitingForBarAdvance,
  ]);

  useEffect(() => {
    if (isPlaying) {
      engineRef.current?.setConfig({
        bpm: effectiveBpm,
        visualOffsetMs: audioLatencyOffsetMs,
      });
    }
  }, [isPlaying, effectiveBpm, audioLatencyOffsetMs]);

  useEffect(() => {
    return () => {
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  // Keyboard shortcuts: Space = Play/Pause/Continue Bar, [ / ] = Tempo -/+ 5%, L = Toggle A-B Loop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        if (isPlaying) stopPlayback();
        else if (waitingForBarAdvance) void continueNextBar();
        else void startPlayback();
      } else if (e.key === "[") {
        setTempoPct((p) => Math.max(25, p - 5));
      } else if (e.key === "]") {
        setTempoPct((p) => Math.min(125, p + 5));
      } else if (e.key.toLowerCase() === "l") {
        setLoopEnabled((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isPlaying,
    waitingForBarAdvance,
    startPlayback,
    continueNextBar,
    stopPlayback,
  ]);

  const activeBar =
    safeBars.find((b) => b.barNumber === activeBarNumber) ?? safeBars[0];
  const { nextBar: nextBarNumber } = getNextBarNumber(
    activeBarNumber,
    totalBars,
    loopEnabled,
    loopStartBar,
    clampedLoopEnd
  );
  const nextBar =
    safeBars.find((b) => b.barNumber === nextBarNumber) ??
    safeBars[0] ??
    activeBar;

  const activeVoicing = activeBar
    ? getChordVoicings(activeBar.chord, song.instrument, song.tuningId)[0]
    : undefined;
  const activeSoundSpecs = useMemo(
    () => (activeVoicing ? getVoicingSoundSpecs(activeVoicing) : []),
    [activeVoicing]
  );
  const nextVoicing = nextBar
    ? getChordVoicings(nextBar.chord, song.instrument, song.tuningId)[0]
    : undefined;

  const barButtonRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!isPlaying) return;
    const activeEl = barButtonRefs.current[activeBarNumber];
    activeEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [isPlaying, activeBarNumber]);

  const prevLoopCountForRiffRef = useRef(loopIterations);
  const applyRiffLoopOutcome = useCallback(
    (clean: boolean) => {
      const prev = riffStateRef.current;
      if (!prev.enabled) return;
      const next = recordRiffLoopPass(prev, { clean });
      riffStateRef.current = next;
      setRiffState(next);
      setTempoPct(next.currentTempoPct);
      const achievedRatio = computeRiffRepeaterMasteryRatio(next);
      void fetch("/api/srs/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument: song.instrument,
          cardType: "SONG",
          itemKey: song.id,
          displayName: `Song: ${doc.title}`,
          achievedTempoPct: achievedRatio,
        }),
      }).catch(() => {});
      if (next.lastStepDirection === "up") {
        void fetch(`/api/songs/${song.id}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tempoPct: next.currentTempoPct,
            incrementPlay: false,
          }),
        }).catch(() => {});
      }
    },
    [song.id, song.instrument, doc.title]
  );

  useEffect(() => {
    if (
      riffState.enabled &&
      loopEnabled &&
      loopIterations > prevLoopCountForRiffRef.current
    ) {
      applyRiffLoopOutcome(true);
    }
    prevLoopCountForRiffRef.current = loopIterations;
  }, [loopIterations, loopEnabled, riffState.enabled, applyRiffLoopOutcome]);

  const activeStrumIdx =
    strumTokens.length > 0 ? activeBeatInBar % strumTokens.length : 0;

  return (
    <div
      data-testid="song-player-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-5"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href="/songs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline min-h-[44px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Song Library</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {doc.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {doc.artist} · {effectiveBpm} BPM ({tempoPct}%) · {timeSig} ·{" "}
            {transposeSemitones === 0
              ? `Capo ${song.capo}`
              : `Transposed ${transposeSemitones > 0 ? `+${transposeSemitones}` : transposeSemitones} st`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-200 dark:bg-surface-800 p-1">
            {(
              [
                { id: "play-along", label: "Play-Along (No-Mic)" },
                { id: "practice", label: "Practice Mode" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setPlayMode(m.id);
                  if (m.id !== "practice") {
                    setWaitingForBarAdvance(false);
                    playRef.current.state = {
                      ...playRef.current.state,
                      waitingForBarAdvance: false,
                    };
                  }
                }}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold ${
                  playMode === m.id
                    ? "bg-brand-500 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div
            data-testid="chord-simplify-toggle"
            role="group"
            aria-label="Chord Simplification"
            className="flex rounded-xl bg-slate-200 dark:bg-surface-800 p-1"
          >
            {(
              [
                { id: "easy", label: "Easy" },
                { id: "standard", label: "Standard" },
                { id: "full", label: "Full" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSimplificationMode(opt.id)}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold ${
                  simplificationMode === opt.id
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="song-play-btn"
            onClick={() => (isPlaying ? stopPlayback() : void startPlayback())}
            className={`min-h-[44px] px-5 rounded-xl font-semibold text-sm flex items-center gap-2 ${
              isPlaying
                ? "bg-red-500 hover:bg-red-600 text-white"
                : "bg-brand-500 hover:bg-brand-600 text-white"
            }`}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? "Pause (Space)" : "Play (Space)"}</span>
          </button>
        </div>
      </div>

      {/* Controls Bar: Tempo Slow-Downer, Transpose, A-B Loop */}
      {substitutions.length > 0 && (
        <div
          data-testid="simplification-summary"
          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center gap-2"
        >
          <span className="font-semibold uppercase tracking-wider">
            {simplificationMode === "easy" ? "Easy Chords:" : "Standard Chords:"}
          </span>
          {substitutions.map((s) => (
            <span
              key={`${s.original}-${s.simplified}`}
              className="px-2 py-0.5 rounded-md bg-emerald-500/20 font-mono"
            >
              {s.original} → {s.simplified}
            </span>
          ))}
        </div>
      )}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Tempo Slow-Downer (25% - 125% in 5% increments) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>Tempo Slow-Downer</span>
            <span data-testid="tempo-pct-label" className="text-brand-700 dark:text-brand-400">
              {tempoPct}% ({effectiveBpm} BPM)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease tempo 5%"
              onClick={() => setTempoPct((p) => Math.max(25, p - 5))}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              id="song-tempo-slider"
              name="songTempoPct"
              type="range"
              aria-label="Tempo percentage"
              min={25}
              max={125}
              step={5}
              value={tempoPct}
              onChange={(e) => setTempoPct(Number(e.target.value))}
              className="w-full min-h-[44px] accent-brand-500"
            />
            <button
              type="button"
              aria-label="Increase tempo 5%"
              onClick={() => setTempoPct((p) => Math.min(125, p + 5))}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Transpose (-6 to +6) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>Transpose / Capo Key</span>
            <span className="text-brand-700 dark:text-brand-400">
              {transposeSemitones > 0
                ? `+${transposeSemitones}`
                : transposeSemitones}{" "}
              semitones
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Transpose down"
              onClick={() => setTransposeSemitones((s) => Math.max(-6, s - 1))}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              id="song-transpose-slider"
              name="songTransposeSemitones"
              type="range"
              aria-label="Transpose semitones"
              min={-6}
              max={6}
              step={1}
              value={transposeSemitones}
              onChange={(e) => setTransposeSemitones(Number(e.target.value))}
              className="w-full min-h-[44px] accent-brand-500"
            />
            <button
              type="button"
              aria-label="Transpose up"
              onClick={() => setTransposeSemitones((s) => Math.min(6, s + 1))}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* A-B Section Looper */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>A-B Section Looper (1-bar count-in)</span>
            <span className="text-emerald-700 dark:text-emerald-400">
              {loopEnabled
                ? `Bars ${loopStartBar}–${clampedLoopEnd} (${loopIterations}x)`
                : "Off"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="song-loop-start"
              name="songLoopStartBar"
              aria-label="Loop Start Bar"
              value={loopStartBar}
              onChange={(e) => setLoopStartBar(Number(e.target.value))}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-2.5 text-xs font-semibold"
            >
              {doc.bars.map((b) => (
                <option key={`a-${b.barNumber}`} value={b.barNumber}>
                  A: Bar {b.barNumber}
                </option>
              ))}
            </select>
            <select
              id="song-loop-end"
              name="songLoopEndBar"
              aria-label="Loop End Bar"
              value={clampedLoopEnd}
              onChange={(e) => setLoopEndBar(Number(e.target.value))}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-2.5 text-xs font-semibold"
            >
              {doc.bars.map((b) => (
                <option key={`b-${b.barNumber}`} value={b.barNumber}>
                  B: Bar {b.barNumber}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="ab-loop-toggle"
              aria-pressed={loopEnabled}
              onClick={() => setLoopEnabled((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                loopEnabled
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            >
              <Repeat className="h-4 w-4" />
              <span>{loopEnabled ? "Loop On (L)" : "Loop Off (L)"}</span>
            </button>

            <button
              type="button"
              data-testid="riff-repeater-toggle"
              aria-pressed={riffState.enabled}
              onClick={() => {
                setRiffState((prev) => {
                  const nextEnabled = !prev.enabled;
                  if (nextEnabled) {
                    setLoopEnabled(true);
                    const fresh = createRiffRepeaterState(
                      { startTempoPct: 60, targetTempoPct: 100, stepPct: 5, cleanPassesRequired: 2 },
                      true
                    );
                    setTempoPct(fresh.currentTempoPct);
                    return fresh;
                  }
                  return { ...prev, enabled: false };
                });
              }}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ${
                riffState.enabled
                  ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            >
              {riffState.enabled ? "Riff Repeater On" : "Riff Repeater (+5%)"}
            </button>
          </div>
        </div>
      </div>

      {/* F15: Riff Repeater Auto-Speed-Up Strip */}
      {riffState.enabled && (
        <div
          data-testid="riff-repeater-panel"
          className="rounded-2xl border border-brand-500/35 bg-brand-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="space-y-1">
            <div className="font-bold text-sm text-brand-800 dark:text-brand-300">
              Riff Repeater · {riffState.currentTempoPct}% → {riffState.targetTempoPct}% · Clean Streak{" "}
              {riffState.cleanStreak}/{riffState.cleanPassesRequired}
            </div>
            <p data-testid="riff-feedback" className="text-slate-700 dark:text-slate-300">
              {riffState.lastFeedback}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="riff-clean-pass-btn"
              onClick={() => applyRiffLoopOutcome(true)}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs"
            >
              Log Clean Loop Pass
            </button>
            <button
              type="button"
              data-testid="riff-miss-pass-btn"
              onClick={() => applyRiffLoopOutcome(false)}
              className="min-h-[44px] px-4 rounded-xl border border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200 font-semibold text-xs"
            >
              Log Missed Pass
            </button>
          </div>
        </div>
      )}

      {/* Synchronized Strumming Pattern Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Strum ({song.strummingPattern}):
          </span>
          <div className="flex items-center gap-1.5">
            {strumTokens.map((tok, idx) => {
              const active = isPlaying && !isCountingIn && activeStrumIdx === idx;
              return (
                <span
                  key={idx}
                  className={`h-10 w-10 rounded-xl border flex flex-col items-center justify-center text-sm font-bold transition-transform ${
                    active
                      ? "border-brand-500 bg-brand-500 text-white scale-110"
                      : tok.kind === "chuck"
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                        : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-surface-800 text-slate-800 dark:text-slate-200"
                  }`}
                  title={tok.kind === "chuck" ? "Chuck / Percussive Mute" : tok.kind}
                >
                  {tok.kind === "down" ? (
                    <ArrowDown className="h-4 w-4" />
                  ) : tok.kind === "up" ? (
                    <ArrowUp className="h-4 w-4" />
                  ) : tok.kind === "chuck" ? (
                    <X className="h-4 w-4" />
                  ) : (
                    <span>—</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {waitingForBarAdvance && !isPlaying && (
            <button
              type="button"
              data-testid="practice-continue-btn"
              onClick={() => void continueNextBar()}
              className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Continue Bar (Space)</span>
            </button>
          )}
          <span
            data-testid="active-bar-indicator"
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold ${
              isCountingIn
                ? "bg-amber-500/20 text-amber-900 dark:text-amber-300"
                : waitingForBarAdvance
                  ? "bg-amber-500/20 text-amber-900 dark:text-amber-300"
                  : "bg-brand-500/15 text-brand-700 dark:text-brand-400"
            }`}
          >
            {isCountingIn
              ? `Count-In: ${Math.max(1, countInBeat)}/${beatsPerBar}`
              : waitingForBarAdvance
                ? `Practice Pause · Next: Bar ${activeBarNumber} of ${totalBars}`
                : `Bar ${activeBarNumber} of ${totalBars}`}
          </span>
          <button
            type="button"
            aria-label="Reset cursor to Bar 1"
            onClick={() => {
              stopPlayback();
              const nextStart = loopEnabled ? loopStartBar : 1;
              setWaitingForBarAdvance(false);
              setActiveBarNumber(nextStart);
              setActiveBeatInBar(0);
              setLoopIterations(0);
              playRef.current.state = createSongPlaybackState({
                startBar: nextStart,
                withCountIn: true,
              });
            }}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Split Music Stand Layout (iPad & Laptop side-by-side) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-start">
        {/* Left: Interactive Bar & ChordPro Sheet */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Interactive Bar Grid{" "}
                <span className="font-normal normal-case">(tap bar to loop)</span>
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                Beat {activeBeatInBar + 1}/{beatsPerBar}
              </span>
            </div>

            {safeBars.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-800/50 p-4 text-xs text-slate-600 dark:text-slate-400">
                No chord bars found in this ChordPro chart yet.
              </div>
            ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {safeBars.map((bar) => {
                const isActive = !isCountingIn && activeBarNumber === bar.barNumber;
                const inLoop =
                  loopEnabled &&
                  bar.barNumber >= loopStartBar &&
                  bar.barNumber <= clampedLoopEnd;

                return (
                  <button
                    key={bar.barNumber}
                    ref={(el) => {
                      barButtonRefs.current[bar.barNumber] = el;
                    }}
                    type="button"
                    data-testid={`song-bar-${bar.barNumber}`}
                    data-active={isActive ? "true" : "false"}
                    onClick={() => {
                      setWaitingForBarAdvance(false);
                      setActiveBarNumber(bar.barNumber);
                      setActiveBeatInBar(0);
                      playRef.current.state = createSongPlaybackState({
                        startBar: bar.barNumber,
                        withCountIn: true,
                      });
                      if (!loopEnabled) {
                        setLoopStartBar(bar.barNumber);
                        setLoopEndBar(Math.min(totalBars, bar.barNumber + 3));
                      }
                    }}
                    className={`min-h-[76px] p-3 rounded-xl border text-left transition-all ${
                      isActive
                        ? "border-brand-500 bg-brand-500/20 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
                        : inLoop
                          ? "border-emerald-500/50 bg-emerald-500/10"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/50"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                      <span>Bar {bar.barNumber}</span>
                      <span className="truncate max-w-[70px]">{bar.section}</span>
                    </div>
                    <div className="text-lg font-extrabold text-brand-700 dark:text-brand-400 mt-0.5">
                      {bar.chord}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {bar.lyricPreview || "..."}
                    </div>
                  </button>
                );
              })}
            </div>
            )}
          </section>

          {/* ChordPro Lyric Sheet */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-5">
            {safeSections.map((section, sIdx) => (
              <div key={`${section.name}-${sIdx}`} className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                  {section.name}
                </h3>
                <div className="space-y-3">
                  {section.lines.map((line, lIdx) => (
                    <div
                      key={lIdx}
                      className="flex flex-wrap items-end gap-x-1.5 gap-y-2 leading-relaxed"
                    >
                      {line.tokens.map((tok, tIdx) => (
                        <span key={tIdx} className="inline-flex flex-col">
                          {tok.chord && (
                            <span className="text-xs font-extrabold text-brand-700 dark:text-brand-400 font-mono">
                              {tok.chord}
                            </span>
                          )}
                          <span className="text-sm sm:text-base">
                            {tok.lyric || "\u00A0"}
                          </span>
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        </div>

        {/* Right: Pinned Music Stand Chord Previews */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                Active Chord ({activeBar?.chord ?? "C"})
              </div>
              {activeVoicing && (
                <button
                  type="button"
                  data-testid="song-hear-chord-btn"
                  onClick={() =>
                    void playChordFrequencies(
                      activeSoundSpecs.map((s) => s.frequencyHz),
                      { instrument: song.instrument, mode: "strum" }
                    )
                  }
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Volume2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                  <span>Hear Chord</span>
                </button>
              )}
            </div>
            {activeVoicing && (
              <ChordDiagram
                voicing={activeVoicing}
                leftHanded={isLeftHanded}
                showTitle
              />
            )}
          </div>

          {nextVoicing && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-2 opacity-90">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Up Next: {nextBar?.chord}
              </div>
              <ChordDiagram
                voicing={nextVoicing}
                leftHanded={isLeftHanded}
                className="max-w-[140px]"
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
