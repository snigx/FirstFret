"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Lock, Mic, MicOff, Unlock, Volume2 } from "lucide-react";
import {
  TUNER_IN_TUNE_CENTS,
  TunerSessionTracker,
  type MatchedTunerReading,
  type OctaveWarning,
} from "@/core/dsp";
import {
  TUNING_PRESETS,
  getDefaultTuningId,
  getTuningById,
  type InstrumentKey,
  type StringSpec,
} from "@/core/tunings/presets";
import { playPluckedFrequency, playTuningLockChime } from "@/audio/sound-engine";
import { useAppStore } from "@/store/useAppStore";
import { HeadstockSvg } from "./HeadstockSvg";
import { TunerMeter } from "./TunerMeter";

type TunerMode = "auto" | "manual" | "chromatic";

interface TunerClientProps {
  initialInstrument: InstrumentKey;
  initialTuningId: string;
  initialTuningsByInstrument?: Partial<Record<InstrumentKey, string>>;
  isGuest?: boolean;
}

export function TunerClient({
  initialInstrument,
  initialTuningId,
  initialTuningsByInstrument,
  isGuest = false,
}: TunerClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const setStoreInstrument = useAppStore((s) => s.setActiveInstrument);

  const savedTuningsRef = useRef<Record<InstrumentKey, string>>({
    GUITAR:
      initialTuningsByInstrument?.GUITAR ??
      (initialInstrument === "GUITAR"
        ? initialTuningId
        : getDefaultTuningId("GUITAR")),
    UKULELE:
      initialTuningsByInstrument?.UKULELE ??
      (initialInstrument === "UKULELE"
        ? initialTuningId
        : getDefaultTuningId("UKULELE")),
  });

  const [instrument, setInstrument] = useState<InstrumentKey>(initialInstrument);
  const [tuningId, setTuningId] = useState<string>(initialTuningId);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);
  const [mode, setMode] = useState<TunerMode>("auto");
  const [lockedStringNumber, setLockedStringNumber] = useState<number | null>(
    null
  );
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [reading, setReading] = useState<MatchedTunerReading | null>(null);
  const [octaveWarning, setOctaveWarning] = useState<OctaveWarning | null>(null);
  const [tunedStrings, setTunedStrings] = useState<number[]>([]);
  const [inTuneProgressPct, setInTuneProgressPct] = useState(0);

  const trackerRef = useRef<TunerSessionTracker>(new TunerSessionTracker());
  const micContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const isMountedRef = useRef(true);
  const micRequestSeqRef = useRef(0);

  // Sync with top-bar / sidebar Instrument Switcher when signed in
  useEffect(() => {
    if (!isGuest && storeHydrated && storeInstrument !== instrument) {
      setInstrument(storeInstrument);
      const savedTuning =
        savedTuningsRef.current[storeInstrument] ??
        getDefaultTuningId(storeInstrument);
      setTuningId(savedTuning);
      setLockedStringNumber(null);
      trackerRef.current.reset();
      setTunedStrings([]);
      setReading(null);
      setOctaveWarning(null);
    }
  }, [isGuest, storeHydrated, storeInstrument, instrument]);

  const presetsForInstrument = useMemo(
    () => TUNING_PRESETS.filter((p) => p.instrument === instrument),
    [instrument]
  );

  const activePreset = useMemo(
    () =>
      getTuningById(tuningId) ??
      presetsForInstrument[0] ??
      TUNING_PRESETS[0],
    [tuningId, presetsForInstrument]
  );

  // Keep refs updated for AudioWorklet message listener without restarting mic
  const modeRef = useRef(mode);
  const presetRef = useRef(activePreset);
  const lockedStringRef = useRef(lockedStringNumber);
  const chimeRef = useRef(chimeEnabled);
  modeRef.current = mode;
  presetRef.current = activePreset;
  lockedStringRef.current = lockedStringNumber;
  chimeRef.current = chimeEnabled;

  const stopMicrophone = useCallback(() => {
    micRequestSeqRef.current += 1;

    workletNodeRef.current?.port.close();
    workletNodeRef.current?.disconnect();
    workletNodeRef.current = null;

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (micContextRef.current) {
      void micContextRef.current.close().catch(() => {});
      micContextRef.current = null;
    }

    if (isMountedRef.current) {
      setIsListening(false);
      setReading(null);
      setOctaveWarning(null);
      setInTuneProgressPct(0);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopMicrophone();
    };
  }, [stopMicrophone]);

  async function startMicrophone() {
    setMicError(null);
    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMicError(
        "Microphone capture requires HTTPS (secure context) and browser audio permissions. You can still use Manual Ear-Training Mode below."
      );
      return;
    }

    const requestId = ++micRequestSeqRef.current;
    const isStale = () =>
      !isMountedRef.current || micRequestSeqRef.current !== requestId;

    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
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

      const source = ctx.createMediaStreamSource(stream);
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 60;

      const workletNode = new AudioWorkletNode(
        ctx,
        "firstfret-pitch-processor",
        {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        }
      );

      // Silent sink guarantees Chromium pulls AudioWorkletProcessor.process() with zero speaker output
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      source.connect(highpass);
      highpass.connect(workletNode);
      workletNode.connect(silentGain);
      silentGain.connect(ctx.destination);

      trackerRef.current.reset();

      workletNode.port.onmessage = (event) => {
        if (isStale()) return;

        const msg = event.data as
          | { type: "pitch"; frequencyHz: number; clarity: number; timestampMs: number }
          | { type: "silence"; timestampMs: number };

        const snapshot = trackerRef.current.processFrame({
          frequencyHz: msg.type === "pitch" ? msg.frequencyHz : null,
          clarity: msg.type === "pitch" ? msg.clarity : 0,
          timestampMs: msg.timestampMs ?? performance.now(),
          preset: presetRef.current,
          chromaticMode: modeRef.current === "chromatic",
          lockedStringNumber:
            modeRef.current === "manual" ? lockedStringRef.current : null,
        });

        setReading(snapshot.reading);
        setOctaveWarning(snapshot.reading?.octaveWarning ?? null);
        setTunedStrings(snapshot.tunedStrings);
        setInTuneProgressPct(snapshot.inTuneProgressPct);

        if (snapshot.justLockedStringNumber !== null && chimeRef.current) {
          void playTuningLockChime().catch(() => {});
        }
      };

      mediaStreamRef.current = stream;
      micContextRef.current = ctx;
      workletNodeRef.current = workletNode;
      setIsListening(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) {
        void ctx.close().catch(() => {});
      }
      if (!isStale()) {
        stopMicrophone();
        setMicError(
          "Microphone access was denied or no input device was found. Grant mic access in your browser settings or tap any string peg to tune by ear."
        );
      }
    }
  }

  function handleInstrumentChange(next: InstrumentKey) {
    setInstrument(next);
    if (!isGuest) {
      setStoreInstrument(next);
      void fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeInstrument: next }),
      }).catch(() => {});
    }
    const nextTuning =
      savedTuningsRef.current[next] ?? getDefaultTuningId(next);
    setTuningId(nextTuning);
    setLockedStringNumber(null);
    trackerRef.current.reset();
    setTunedStrings([]);
    setReading(null);
    setOctaveWarning(null);
  }

  function handlePresetChange(nextId: string) {
    savedTuningsRef.current[instrument] = nextId;
    setTuningId(nextId);
    setLockedStringNumber(null);
    trackerRef.current.reset();
    setTunedStrings([]);
    setReading(null);
    setOctaveWarning(null);
    if (!isGuest) {
      void fetch(`/api/me/profile/${instrument.toLowerCase()}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeTuningId: nextId }),
      }).catch(() => {});
    }
  }

  function handlePegClick(spec: StringSpec) {
    void playPluckedFrequency(spec.frequencyHz, { instrument });
    if (mode === "manual") {
      setLockedStringNumber(spec.stringNumber);
    } else if (mode === "auto") {
      setMode("manual");
      setLockedStringNumber(spec.stringNumber);
    }
  }

  return (
    <div
      data-testid="tuner-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-5"
    >
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Guitar &amp; Ukulele Tuner
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {activePreset.name} · ±{TUNER_IN_TUNE_CENTS} cents lock-on
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Tuner Instrument"
            className="flex rounded-xl bg-slate-200 dark:bg-surface-800 p-1"
          >
            {(["GUITAR", "UKULELE"] as InstrumentKey[]).map((inst) => (
              <button
                key={inst}
                type="button"
                onClick={() => handleInstrumentChange(inst)}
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

          <button
            type="button"
            data-testid="tuner-mic-toggle"
            onClick={() => (isListening ? stopMicrophone() : void startMicrophone())}
            className={`min-h-[44px] px-5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-colors ${
              isListening
                ? "bg-red-500 hover:bg-red-600 text-white"
                : "bg-brand-500 hover:bg-brand-600 text-white"
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-4 w-4" />
                <span>Stop Tuner</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                <span>Start Microphone</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mode + Tuning Preset Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-3.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tuner Mode">
          {(
            [
              { id: "auto", label: "Auto-Detect" },
              { id: "manual", label: "Manual / Ear" },
              { id: "chromatic", label: "Chromatic" },
            ] as { id: TunerMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                if (m.id !== "manual") setLockedStringNumber(null);
              }}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                mode === m.id
                  ? "bg-brand-500/15 text-brand-500 border border-brand-500"
                  : "border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              }`}
            >
              {m.label}
            </button>
          ))}

          {mode === "manual" && lockedStringNumber !== null && (
            <button
              type="button"
              onClick={() => {
                setMode("auto");
                setLockedStringNumber(null);
              }}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>Unlock Auto</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="tuning-preset" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tuning:
          </label>
          <select
            id="tuning-preset"
            data-testid="tuning-preset-select"
            value={activePreset.id}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm font-medium"
          >
            {presetsForInstrument.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setChimeEnabled((v) => !v)}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 ${
              chimeEnabled
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                : "border-slate-300 dark:border-slate-700 text-slate-400"
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>Lock Chime {chimeEnabled ? "On" : "Off"}</span>
          </button>
        </div>
      </div>

      {/* High-G vs Low-G Octave Warning Banner */}
      {octaveWarning && (
        <div
          role="status"
          data-testid="octave-warning"
          className="rounded-2xl border border-amber-500/50 bg-amber-500/15 px-4 py-3.5 flex items-start gap-3 text-sm text-amber-200"
        >
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <div className="font-semibold text-amber-300">
              Ukulele Octave Safety Warning
            </div>
            <p>{octaveWarning.message}</p>
          </div>
          {octaveWarning.type === "low-g-on-high-g" && (
            <button
              type="button"
              onClick={() => handlePresetChange("uke-low-g")}
              className="min-h-[44px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold shrink-0"
            >
              Switch to Low-G
            </button>
          )}
        </div>
      )}

      {/* Mic Permission / Secure Context Fallback Banner */}
      {micError && (
        <div
          role="alert"
          data-testid="mic-fallback"
          className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3.5 text-sm text-red-200 space-y-1"
        >
          <div className="font-semibold text-red-300">
            Microphone Unavailable — Manual Ear-Training Mode Active
          </div>
          <p>{micError}</p>
        </div>
      )}

      {/* Split Layout: Meter + Headstock (Side-by-side on iPad Landscape & Laptop) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <TunerMeter
          reading={reading}
          isListening={isListening}
          inTuneProgressPct={inTuneProgressPct}
        />

        <div className="flex flex-col h-full space-y-3">
          <HeadstockSvg
            preset={activePreset}
            activeStringNumber={reading?.matchedString?.stringNumber ?? null}
            lockedStringNumber={mode === "manual" ? lockedStringNumber : null}
            tunedStrings={tunedStrings}
            onPegClick={handlePegClick}
          />
          {mode === "manual" && lockedStringNumber !== null && (
            <div className="rounded-xl border border-brand-500/30 bg-brand-500/10 px-4 py-2.5 text-xs text-brand-300 flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Locked to String {lockedStringNumber}. Tap any peg to hear its reference tone again.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
