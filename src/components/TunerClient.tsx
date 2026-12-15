"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Volume2, VolumeX } from "lucide-react";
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

type TunerMode = "auto" | "chromatic";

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
  const userPausedRef = useRef(false);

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

  const modeRef = useRef(mode);
  const presetRef = useRef(activePreset);
  const lockedStringRef = useRef(lockedStringNumber);
  const chimeRef = useRef(chimeEnabled);
  modeRef.current = mode;
  presetRef.current = activePreset;
  lockedStringRef.current = lockedStringNumber;
  chimeRef.current = chimeEnabled;

  const stopMicrophone = useCallback((byUser = false) => {
    if (byUser) {
      userPausedRef.current = true;
    }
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

  const startMicrophone = useCallback(
    async (options?: { silentAutoStart?: boolean }) => {
      const silentAutoStart = options?.silentAutoStart === true;
      userPausedRef.current = false;
      setMicError(null);
      if (
        typeof window === "undefined" ||
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        if (!silentAutoStart) {
          setMicError(
            "Microphone capture requires HTTPS (secure context) and browser audio permissions. Tap any string peg on the headstock to tune by ear."
          );
        }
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
          if (silentAutoStart) {
            await Promise.race([
              ctx.resume().catch(() => {}),
              new Promise((resolve) => setTimeout(resolve, 350)),
            ]);
            if ((ctx.state as AudioContextState) !== "running") {
              stream.getTracks().forEach((t) => t.stop());
              void ctx.close().catch(() => {});
              stopMicrophone(false);
              return;
            }
          } else {
            await ctx.resume();
          }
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
            modeRef.current === "auto" ? lockedStringRef.current : null,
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
        stopMicrophone(false);
        if (!silentAutoStart) {
          setMicError(
            "Microphone access was denied or no input device was found. Grant mic access in browser settings or tap any headstock peg to tune by ear."
          );
        }
      }
    }
  }, [stopMicrophone]);

  useEffect(() => {
    isMountedRef.current = true;
    setHydrated(true);

    // Zero-friction auto-start for returning players who already granted mic access
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((status) => {
        if (!isMountedRef.current || status.state !== "granted") return;
        if (!userPausedRef.current) {
          void startMicrophone({ silentAutoStart: true });
        }
      })
      .catch(() => {});

    return () => {
      isMountedRef.current = false;
      stopMicrophone(false);
    };
  }, [startMicrophone, stopMicrophone]);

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
    setMode("auto");
    setLockedStringNumber((prev) =>
      prev === spec.stringNumber ? null : spec.stringNumber
    );
  }

  return (
    <div
      data-testid="tuner-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-4"
    >
      {/* Slim Single-Row Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {instrument === "GUITAR" ? "Guitar Tuner" : "Ukulele Tuner"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activePreset.name} · ±{TUNER_IN_TUNE_CENTS}¢ lock
            </p>
          </div>

          {isGuest && (
            <div
              role="group"
              aria-label="Tuner Instrument"
              className="flex rounded-xl bg-slate-100 dark:bg-surface-800 p-1"
            >
              {(["GUITAR", "UKULELE"] as InstrumentKey[]).map((inst) => (
                <button
                  key={inst}
                  type="button"
                  onClick={() => handleInstrumentChange(inst)}
                  className={`min-h-[44px] px-3.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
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

        <div className="flex flex-wrap items-center gap-2">
          <select
            id="tuning-preset"
            name="tuningPreset"
            aria-label="Tuning Preset"
            data-testid="tuning-preset-select"
            value={activePreset.id}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs sm:text-sm font-medium"
          >
            {presetsForInstrument.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Tuner Mode"
            className="flex rounded-xl bg-slate-100 dark:bg-surface-800 p-0.5"
          >
            {(
              [
                { id: "auto", label: "Auto" },
                { id: "chromatic", label: "Chromatic" },
              ] as { id: TunerMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  if (m.id === "chromatic") setLockedStringNumber(null);
                }}
                className={`min-h-[44px] min-w-[44px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                  mode === m.id
                    ? "bg-brand-500 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label={chimeEnabled ? "Disable lock chime" : "Enable lock chime"}
            title={chimeEnabled ? "Lock Chime: On" : "Lock Chime: Off"}
            onClick={() => setChimeEnabled((v) => !v)}
            className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors ${
              chimeEnabled
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400"
            }`}
          >
            {chimeEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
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
            Microphone Unavailable — Ear-Tuning Reference Active
          </div>
          <p>{micError}</p>
        </div>
      )}

      {/* Split Layout: Pitch Ribbon Meter + Interactive Headstock (Symmetrical h-full) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <TunerMeter
          reading={reading}
          isListening={isListening}
          micError={micError}
          inTuneProgressPct={inTuneProgressPct}
          strings={activePreset.strings}
          tunedStrings={tunedStrings}
          onToggleMic={() =>
            isListening ? stopMicrophone(true) : void startMicrophone()
          }
        />

        <HeadstockSvg
          preset={activePreset}
          activeStringNumber={reading?.matchedString?.stringNumber ?? null}
          lockedStringNumber={mode === "auto" ? lockedStringNumber : null}
          tunedStrings={tunedStrings}
          onPegClick={handlePegClick}
          onUnlockString={() => setLockedStringNumber(null)}
        />
      </div>
    </div>
  );
}
