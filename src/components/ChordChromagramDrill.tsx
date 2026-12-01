"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Mic, Square, Volume2 } from "lucide-react";
import { playChordFrequencies } from "@/audio/sound-engine";
import { getChordVoicings, getVoicingSoundSpecs } from "@/core/chords/catalog";
import {
  CHROMA_PITCH_CLASSES,
  OPEN_CHORD_DRILL_CANDIDATES,
  OpenChordDetectorSession,
  type ChromaFrameMessage,
  type ChromagramMatch,
} from "@/core/dsp/chromagram";
import type { InstrumentKey } from "@/core/tunings/presets";
import { useAppStore } from "@/store/useAppStore";
import { ChordDiagram } from "./ChordDiagram";

interface ChordChromagramDrillProps {
  instrument: InstrumentKey;
  tuningId: string;
}

const UKE_OPEN_CHORDS = ["C", "F", "G", "Am", "Dm", "G7", "C7"] as const;

export function ChordChromagramDrill({
  instrument,
  tuningId,
}: ChordChromagramDrillProps) {
  const handedness = useAppStore((s) => s.handedness);
  const candidates = useMemo(
    () =>
      instrument === "UKULELE"
        ? [...UKE_OPEN_CHORDS]
        : [...OPEN_CHORD_DRILL_CANDIDATES],
    [instrument]
  );

  const [targetIdx, setTargetIdx] = useState(0);
  const targetChord = candidates[targetIdx % candidates.length] ?? "C";
  const voicing = useMemo(
    () => getChordVoicings(targetChord, instrument, tuningId)[0],
    [targetChord, instrument, tuningId]
  );

  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveChroma, setLiveChroma] = useState<number[]>(() =>
    new Array(12).fill(0)
  );
  const [lastMatch, setLastMatch] = useState<ChromagramMatch | null>(null);
  const [hits, setHits] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const sessionRef = useRef<OpenChordDetectorSession | null>(null);
  const targetChordRef = useRef(targetChord);

  useEffect(() => {
    targetChordRef.current = targetChord;
  }, [targetChord]);

  const stopMic = React.useCallback(() => {
    if (workletRef.current) {
      try {
        workletRef.current.port.onmessage = null;
        workletRef.current.disconnect();
      } catch {
        // Ignore
      }
      workletRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setMicActive(false);
  }, []);

  useEffect(() => {
    sessionRef.current = new OpenChordDetectorSession({
      onsetSkipMs: 80,
      framesToAverage: 4,
      candidates,
    });
    return () => stopMic();
  }, [candidates, stopMic]);

  async function startMic() {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      streamRef.current = stream;

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      await ctx.audioWorklet.addModule("/worklets/chroma-processor.js");
      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, "firstfret-chroma-processor");
      workletRef.current = node;

      sessionRef.current?.reset();

      node.port.onmessage = (
        event: MessageEvent<ChromaFrameMessage & { type: string }>
      ) => {
        if (event.data?.type !== "chroma") return;
        setLiveChroma(event.data.chromagram);
        const match = sessionRef.current?.ingestFrame(event.data);
        if (match) {
          setLastMatch(match);
          setAttempts((a) => a + 1);
          if (match.chord === targetChordRef.current) {
            setHits((h) => h + 1);
          }
        }
      };

      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      source.connect(node);
      node.connect(silentGain);
      silentGain.connect(ctx.destination);

      setMicActive(true);
    } catch (err) {
      stopMic();
      setMicError(
        err instanceof Error
          ? err.message
          : "Could not access microphone for open-chord chromagram drill."
      );
    }
  }

  async function saveScore() {
    setSaving(true);
    setSavedNotice(null);
    const pct =
      attempts > 0 ? Math.round((hits / attempts) * 100) : hits > 0 ? 100 : 0;
    try {
      const res = await fetch("/api/drills/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drillType: "CHORD_CHROMAGRAM",
          instrument,
          score: pct,
          targetChords: candidates.slice(0, 6),
          bpm: 72,
          accuracyPct: pct,
          durationSec: 60,
        }),
      });
      if (res.ok) {
        setSavedNotice(`Logged Open-Chord Chromagram drill (${pct}% accuracy).`);
      }
    } finally {
      setSaving(false);
    }
  }

  const isCorrectMatch = lastMatch?.chord === targetChord;

  return (
    <div
      data-testid="chord-chroma-drill"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">
            Open-Chord Chromagram Verification (4096-pt FFT)
          </h2>
          <p className="text-xs text-slate-400">
            Skips 80 ms pick transient, folds 75–1200 Hz harmonics, averages 4 frames &amp; checks cosine similarity against Tonal chord templates. No-Mic Play-Along remains the default in Songs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="chroma-mic-toggle"
            onClick={() => (micActive ? stopMic() : void startMic())}
            className={`min-h-[44px] px-4 rounded-xl font-bold text-xs flex items-center gap-2 ${
              micActive
                ? "bg-red-500 text-white"
                : "bg-brand-500 hover:bg-brand-600 text-white"
            }`}
          >
            {micActive ? (
              <>
                <Square className="h-3.5 w-3.5" />
                <span>Stop Mic</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                <span>Start Chromagram Mic</span>
              </>
            )}
          </button>
        </div>
      </div>

      {micError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          {micError}
        </div>
      )}

      {/* Target Chord Selector */}
      <div className="flex flex-wrap gap-2">
        {candidates.map((chord, idx) => (
          <button
            key={chord}
            type="button"
            onClick={() => {
              setTargetIdx(idx);
              setLastMatch(null);
            }}
            className={`min-h-[44px] min-w-[44px] px-3.5 rounded-xl border text-xs font-bold ${
              targetChord === chord
                ? "border-brand-500 bg-brand-500 text-white"
                : "border-slate-300 dark:border-slate-700"
            }`}
          >
            {chord}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Target Diagram */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400">Target Open/Barre Chord</p>
              <p className="text-2xl font-bold">{targetChord}</p>
            </div>
            {voicing && (
              <button
                type="button"
                onClick={() => {
                  const specs = getVoicingSoundSpecs(voicing);
                  void playChordFrequencies(
                    specs.map((s) => s.frequencyHz),
                    { instrument, mode: "strum" }
                  );
                }}
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
              >
                <Volume2 className="h-4 w-4 text-brand-400" />
                <span>Hear</span>
              </button>
            )}
          </div>
          {voicing && (
            <ChordDiagram
              voicing={voicing}
              leftHanded={handedness === "LEFT"}
            />
          )}
        </div>

        {/* Live 12-Bin Chromagram Meter & Result */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/50 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-400">
                12-Pitch-Class Chromagram (75–1200 Hz)
              </span>
              <span className="font-mono font-bold text-brand-400">
                Hits: {hits} / {attempts}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-1 items-end h-28 pt-2">
              {CHROMA_PITCH_CLASSES.map((pc, idx) => {
                const pct = Math.min(100, Math.round((liveChroma[idx] ?? 0) * 100));
                return (
                  <div key={pc} className="flex flex-col items-center gap-1 h-full justify-end">
                    <div className="w-full bg-slate-200 dark:bg-surface-700 rounded-t h-20 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-brand-500 transition-all duration-75"
                        style={{ height: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {pc}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {lastMatch && (
            <div
              className={`rounded-xl border p-3.5 text-sm flex items-center justify-between ${
                isCorrectMatch
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-200"
              }`}
            >
              <div>
                <p className="font-bold">
                  {isCorrectMatch
                    ? `Clean ${lastMatch.chord} detected!`
                    : `Heard ${lastMatch.chord} (Expected ${targetChord})`}
                </p>
                <p className="text-xs opacity-80">
                  Cosine similarity: {(lastMatch.cosineSimilarity * 100).toFixed(0)}% · Margin:{" "}
                  {(lastMatch.margin * 100).toFixed(0)}%
                </p>
              </div>
              {isCorrectMatch && <CheckCircle2 className="h-5 w-5 shrink-0" />}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTargetIdx((i) => (i + 1) % candidates.length);
                setLastMatch(null);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
            >
              Next Chord
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveScore()}
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
            >
              {saving ? "Saving..." : "Log Session Accuracy"}
            </button>
          </div>
          {savedNotice && (
            <p className="text-xs text-emerald-400 font-medium">{savedNotice}</p>
          )}
        </div>
      </div>
    </div>
  );
}
