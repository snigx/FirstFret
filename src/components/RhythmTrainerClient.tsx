"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Mic,
  MicOff,
  Pause,
  Play,
  Volume2,
} from "lucide-react";
import {
  computeLoopbackLatencyOffsetMs,
  evaluateStrumOnset,
  getPyramidSubdivisionForBar,
  isSilentBarIndex,
  type RhythmTimingClass,
} from "@/core/dsp";
import type { InstrumentKey } from "@/core/tunings/presets";
import { MetronomeEngine } from "@/audio/metronome-engine";
import { registerAudioStopper, stopOtherAudio } from "@/audio/audio-coordinator";
import { useAppStore } from "@/store/useAppStore";

type RhythmMode = "groove-lock" | "silent-bars" | "pyramid";

interface RhythmHitLog {
  id: number;
  offsetMs: number;
  classification: RhythmTimingClass;
  barIndex: number;
}

interface RhythmTrainerClientProps {
  instrument: InstrumentKey;
}

export function RhythmTrainerClient({ instrument }: RhythmTrainerClientProps) {
  const noMicMode = useAppStore((s) => s.noMicMode);
  const audioLatencyOffsetMs = useAppStore((s) => s.audioLatencyOffsetMs);
  const setAudioLatencyOffsetMs = useAppStore((s) => s.setAudioLatencyOffsetMs);

  const [mode, setMode] = useState<RhythmMode>("groove-lock");
  const [bpm, setBpm] = useState(80);
  const [running, setRunning] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [currentBar, setCurrentBar] = useState(0);
  const [isSilentBar, setIsSilentBar] = useState(false);
  const [pyramidStage, setPyramidStage] = useState<
    "quarter" | "eighth" | "triplet" | "sixteenth"
  >("quarter");

  const [hits, setHits] = useState<RhythmHitLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [rhythmError, setRhythmError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  // 4-Click Acoustic Loopback Calibration state
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationHits, setCalibrationHits] = useState<number[]>([]);
  const calibrationClicksRef = useRef<number[]>([]);
  const calibrationOnsetsRef = useRef<number[]>([]);

  const engineRef = useRef<MetronomeEngine | null>(null);
  const expectedBeatsMsRef = useRef<Array<{ timeMs: number; beatIndex: number; barIndex: number }>>([]);
  const ctxPerfOffsetRef = useRef<number>(0);

  const streamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const calibrationCtxRef = useRef<AudioContext | null>(null);
  const calibrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const micSeqRef = useRef(0);
  const isMountedRef = useRef(true);
  const latencyRef = useRef(audioLatencyOffsetMs);
  latencyRef.current = audioLatencyOffsetMs;
  const calibratingRef = useRef(calibrating);
  calibratingRef.current = calibrating;

  const cleanupCalibrationResources = useCallback(() => {
    if (calibrationTimerRef.current) {
      clearTimeout(calibrationTimerRef.current);
      calibrationTimerRef.current = null;
    }
    if (calibrationCtxRef.current && calibrationCtxRef.current.state !== "closed") {
      void calibrationCtxRef.current.close().catch(() => {});
    }
    calibrationCtxRef.current = null;
  }, []);

  const stopMic = useCallback(() => {
    micSeqRef.current += 1;
    workletRef.current?.port.close();
    workletRef.current?.disconnect();
    workletRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (micCtxRef.current) {
      void micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    if (isMountedRef.current) {
      setMicActive(false);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const unregister = registerAudioStopper("rhythm-trainer", () => {
      engineRef.current?.stop();
      if (isMountedRef.current) {
        setRunning(false);
        setIsSilentBar(false);
      }
    });
    return () => {
      isMountedRef.current = false;
      unregister();
      cleanupCalibrationResources();
      engineRef.current?.destroy();
      engineRef.current = null;
      stopMic();
    };
  }, [cleanupCalibrationResources, stopMic]);

  const recordStrumEvent = useCallback((onsetMs: number) => {
    if (calibratingRef.current) {
      calibrationOnsetsRef.current.push(onsetMs);
      setCalibrationHits([...calibrationOnsetsRef.current]);
      return;
    }

    const candidates = expectedBeatsMsRef.current;
    if (candidates.length === 0) return;

    let nearest = candidates[0];
    let minDiff = Math.abs(onsetMs - (nearest.timeMs + latencyRef.current));
    for (const c of candidates) {
      const d = Math.abs(onsetMs - (c.timeMs + latencyRef.current));
      if (d < minDiff) {
        minDiff = d;
        nearest = c;
      }
    }

    const res = evaluateStrumOnset({
      onsetTimeMs: onsetMs,
      expectedBeatTimeMs: nearest.timeMs,
      latencyOffsetMs: latencyRef.current,
    });

    setHits((prev) => [
      {
        id: Date.now() + Math.random(),
        offsetMs: res.offsetMs,
        classification: res.classification,
        barIndex: nearest.barIndex,
      },
      ...prev.slice(0, 15),
    ]);
  }, []);

  async function startRhythmMic() {
    setMicError(null);
    if (micActive) {
      stopMic();
      return;
    }
    if (noMicMode) {
      setMicError("No-Mic Mode is active in Settings. Turn it off to detect strums with your microphone.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Microphone onset detection is unavailable in this browser. Use the Touch Tap Strums button instead.");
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
      if (ctx.state === "suspended") await ctx.resume();
      if (isStale()) {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
        return;
      }
      await ctx.audioWorklet.addModule("/worklets/onset-processor.js");
      if (isStale()) {
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close().catch(() => {});
        return;
      }

      ctxPerfOffsetRef.current = performance.now() - ctx.currentTime * 1000;
      const src = ctx.createMediaStreamSource(stream);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 80;

      const worklet = new AudioWorkletNode(ctx, "firstfret-onset-processor", {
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
        if (isStale() || ev.data?.type !== "onset") return;
        const onsetPerfMs = ev.data.timestampMs + ctxPerfOffsetRef.current;
        recordStrumEvent(onsetPerfMs);
      };

      streamRef.current = stream;
      micCtxRef.current = ctx;
      workletRef.current = worklet;
      setMicActive(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) void ctx.close().catch(() => {});
      if (!isStale()) {
        stopMic();
        setMicError("Microphone access was denied or no input device was detected. Allow microphone permission in browser settings or tap strums manually.");
      }
    }
  }

  useEffect(() => {
    if (!running) {
      engineRef.current?.stop();
      setIsSilentBar(false);
      return;
    }

    stopOtherAudio("rhythm-trainer");
    if (!engineRef.current) {
      engineRef.current = new MetronomeEngine();
    }
    const engine = engineRef.current;
    expectedBeatsMsRef.current = [];

    engine.setBarConfigResolver((barIdx) => {
      if (mode === "silent-bars") {
        return { muted: isSilentBarIndex(barIdx, 2, 1), subdivision: "quarter" };
      }
      if (mode === "pyramid") {
        return { muted: false, subdivision: getPyramidSubdivisionForBar(barIdx) };
      }
      return {
        muted: false,
        subdivision: instrument === "UKULELE" ? "eighth" : "eighth",
      };
    });

    engine.setAudioScheduledCallback((ev) => {
      if (ev.subIndex !== 0) return;
      const ctxNowSec = engine.getContextCurrentTimeSec();
      if (ctxNowSec === null) return;
      const offsetMs = performance.now() - ctxNowSec * 1000;
      expectedBeatsMsRef.current.push({
        timeMs: ev.timeSec * 1000 + offsetMs,
        beatIndex: ev.beatIndex,
        barIndex: ev.barIndex,
      });
      if (expectedBeatsMsRef.current.length > 24) {
        expectedBeatsMsRef.current.shift();
      }
    });

    engine.setVisualCallback((ev) => {
      if (ev.subIndex === 0) {
        setCurrentBeat(ev.beatIndex);
        setCurrentBar(ev.barIndex);
        if (mode === "silent-bars") {
          setIsSilentBar(isSilentBarIndex(ev.barIndex, 2, 1));
        } else if (mode === "pyramid") {
          setPyramidStage(getPyramidSubdivisionForBar(ev.barIndex));
        } else {
          setIsSilentBar(false);
        }
      }
    });

    void engine.start({
      bpm,
      timeSignature: "4/4",
      subdivision: "eighth",
      groove: instrument === "UKULELE" ? "island" : "folk",
      visualOffsetMs: audioLatencyOffsetMs,
      muted: false,
    });

    return () => {
      engine.stop();
    };
  }, [running, bpm, mode, instrument, audioLatencyOffsetMs]);

  async function run4ClickCalibration() {
    cleanupCalibrationResources();
    setSavedMsg(null);
    calibrationClicksRef.current = [];
    calibrationOnsetsRef.current = [];
    setCalibrationHits([]);
    setCalibrating(true);
    stopOtherAudio("rhythm-trainer");

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    calibrationCtxRef.current = ctx;
    if (ctx.state === "suspended") await ctx.resume();
    if (!isMountedRef.current || calibrationCtxRef.current !== ctx) {
      void ctx.close().catch(() => {});
      return;
    }

    const perfNow = performance.now();
    const clickSpacingMs = 650;
    for (let i = 0; i < 4; i++) {
      const startTime = ctx.currentTime + 0.15 + (i * clickSpacingMs) / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(1000, startTime);
      gain.gain.setValueAtTime(0.35, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.07);
      calibrationClicksRef.current.push(perfNow + 150 + i * clickSpacingMs);
    }

    calibrationTimerRef.current = setTimeout(() => {
      calibrationTimerRef.current = null;
      if (calibrationCtxRef.current === ctx) {
        calibrationCtxRef.current = null;
      }
      void ctx.close().catch(() => {});
      if (!isMountedRef.current) return;

      setCalibrating(false);
      if (calibrationOnsetsRef.current.length < 2) {
        setSavedMsg(
          "Calibration canceled: fewer than 2 hits detected. Enable mic or tap Calibration Hit on all 4 clicks."
        );
        return;
      }

      const offset = computeLoopbackLatencyOffsetMs(
        calibrationClicksRef.current,
        calibrationOnsetsRef.current
      );
      setAudioLatencyOffsetMs(offset);
      try {
        localStorage.setItem("ff_latency_offset_ms", String(offset));
      } catch {
        // Ignore storage error
      }
      void fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioLatencyOffsetMs: offset }),
      }).catch(() => {});
      setSavedMsg(`Loopback calibrated: ${offset} ms offset saved.`);
    }, 3100);
  }

  async function saveRhythmSession() {
    if (hits.length === 0 || saving) return;
    setSaving(true);
    setSavedMsg(null);
    setRhythmError(null);
    const onTimeCount = hits.filter((h) => h.classification === "on-time").length;
    const accuracyPct = Math.round((onTimeCount / hits.length) * 100);
    const drillType =
      mode === "silent-bars"
        ? "SILENT_BARS"
        : mode === "pyramid"
          ? "RHYTHM_PYRAMID"
          : "RHYTHM_LOCK";

    try {
      const res = await fetch("/api/drills/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          drillType,
          targetKey: `${instrument.toLowerCase()}-${mode}`,
          score: accuracyPct,
          bpm,
          accuracyPct,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setRhythmError(
          errBody?.error ?? "Unable to save rhythm accuracy right now."
        );
        return;
      }
      setSavedMsg(`Saved ${accuracyPct}% on-time rhythm accuracy!`);
      void fetch("/api/srs/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          cardType: "RHYTHM",
          itemKey: mode,
          displayName: `Rhythm: ${mode}`,
          accuracyPct,
        }),
      }).catch(() => {});
    } catch {
      setRhythmError("Network error while saving rhythm session.");
    } finally {
      setSaving(false);
    }
  }

  const onTimeCount = hits.filter((h) => h.classification === "on-time").length;
  const accuracyPct =
    hits.length > 0 ? Math.round((onTimeCount / hits.length) * 100) : 100;

  return (
    <div data-testid="rhythm-trainer-panel" className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">
              Muted-String Rhythm &amp; Silent Bars Trainer
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Rest your fretting fingers lightly over all strings and lock strumming timing via FFT Spectral Flux onset detection or Touch Tap.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "groove-lock", label: "Muted Groove Lock" },
                { id: "silent-bars", label: "Silent Bars" },
                { id: "pyramid", label: "Rhythm Pyramids" },
              ] as Array<{ id: RhythmMode; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`rhythm-mode-${m.id}`}
                onClick={() => {
                  setMode(m.id);
                  setHits([]);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ${
                  mode === m.id
                    ? "border-brand-500 bg-brand-500 text-white"
                    : "border-slate-300 dark:border-slate-700"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label htmlFor="rhythm-trainer-bpm" className="text-xs font-semibold flex items-center gap-2">
            <span>{bpm} BPM</span>
            <input
              id="rhythm-trainer-bpm"
              name="rhythmTrainerBpm"
              type="range"
              aria-label="Rhythm Trainer BPM"
              min={50}
              max={160}
              step={5}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="accent-brand-500 min-h-[44px]"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="rhythm-start-btn"
              onClick={() => setRunning((r) => !r)}
              className={`min-h-[44px] px-5 rounded-xl text-sm font-semibold flex items-center gap-2 ${
                running ? "bg-red-500 text-white" : "bg-brand-500 text-white"
              }`}
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{running ? "Stop Beat" : "Start Trainer"}</span>
            </button>

            {!noMicMode && (
              <button
                type="button"
                data-testid="rhythm-mic-btn"
                onClick={() => void startRhythmMic()}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                  micActive
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : "border-slate-300 dark:border-slate-700"
                }`}
              >
                {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{micActive ? "Onset Mic Active" : "Listen With Mic"}</span>
              </button>
            )}
          </div>
        </div>

        {micError && (
          <div
            role="alert"
            data-testid="rhythm-mic-error"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
          >
            {micError}
          </div>
        )}

        {/* Visual Beat / Silent Bar Display */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-950/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {isSilentBar ? (
            <div
              data-testid="silent-bar-hidden-cue"
              className="text-sm font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2"
            >
              <Activity className="h-4 w-4 animate-pulse" />
              <span>Silent Bar #{currentBar + 1} — Keep internal count!</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {[0, 1, 2, 3].map((b) => (
                <div
                  key={b}
                  className={`h-11 w-11 rounded-xl flex items-center justify-center font-extrabold text-sm transition-transform ${
                    running && currentBeat === b
                      ? b === 0
                        ? "bg-brand-500 text-white scale-110"
                        : "bg-emerald-500 text-slate-950 scale-105"
                      : "bg-slate-200 dark:bg-surface-800 text-slate-700 dark:text-slate-400"
                  }`}
                >
                  {b + 1}
                </div>
              ))}
              <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                Bar {currentBar + 1}
                {mode === "pyramid" ? ` · Stage: ${pyramidStage}` : ""}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="rhythm-tap-btn"
              onClick={() => recordStrumEvent(performance.now())}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm"
            >
              {calibrating ? "Tap 4 Clicks!" : "Tap / Strum Beat"}
            </button>
            <button
              type="button"
              onClick={() => void saveRhythmSession()}
              disabled={hits.length === 0 || saving}
              className="min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-50 text-xs font-semibold"
            >
              {saving ? "Saving..." : `Save (${accuracyPct}%)`}
            </button>
          </div>
        </div>

        {/* 4-Click Acoustic Loopback Calibration */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-950/40 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Volume2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              4-Click Acoustic Loopback Calibration (Offset: {audioLatencyOffsetMs} ms)
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              Clap, strum, or tap on all 4 clicks to auto-calibrate mic + speaker latency.
            </p>
          </div>
          <button
            type="button"
            data-testid="loopback-calibrate-btn"
            disabled={calibrating}
            onClick={() => void run4ClickCalibration()}
            className="min-h-[44px] px-4 rounded-xl border border-brand-500/40 bg-brand-500/15 text-brand-800 dark:text-brand-300 font-semibold"
          >
            {calibrating
              ? `Listening (${calibrationHits.length}/4)...`
              : "Run 4-Click Calibrate"}
          </button>
        </div>

        {rhythmError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            {rhythmError}
          </div>
        )}

        {savedMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        {hits.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {hits.slice(0, 8).map((h) => (
              <span
                key={h.id}
                data-testid="rhythm-hit-badge"
                className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                  h.classification === "on-time"
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : h.classification === "early"
                      ? "border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                }`}
              >
                {h.classification === "on-time"
                  ? "On-Time"
                  : h.classification === "early"
                    ? "Early"
                    : "Late"}{" "}
                ({h.offsetMs >= 0 ? `+${h.offsetMs}` : h.offsetMs} ms)
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
