"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FileAudio,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Upload,
} from "lucide-react";
import { stopOtherAudio, registerAudioStopper } from "@/audio/audio-coordinator";
import {
  LocalStretchEngine,
  type LoadedLocalAudioInfo,
} from "@/audio/local-stretch-engine";

const MAX_LOCAL_AUDIO_BYTES = 50 * 1024 * 1024;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

/**
 * Generates an in-memory 4-second acoustic-style demo WAV Blob (zero network cost)
 * so learners can immediately audition the Signalsmith Stretch looper without picking a file first.
 */
function buildBuiltInDemoWavBlob(): Blob {
  const sampleRate = 22050;
  const durationSec = 4;
  const numSamples = sampleRate * durationSec;
  const pcm = new Int16Array(numSamples);
  const freqs = [196.0, 246.94, 293.66, 392.0]; // G major arpeggio

  for (let i = 0; i < numSamples; i++) {
    const noteIdx = Math.min(3, Math.floor((i / numSamples) * 4));
    const tLocal = (i % (sampleRate * 1)) / sampleRate;
    const f = freqs[noteIdx];
    const env = Math.exp(-tLocal * 3.5);
    const val =
      (0.55 * Math.sin(2 * Math.PI * f * tLocal) +
        0.25 * Math.sin(2 * Math.PI * f * 2 * tLocal)) *
      env;
    pcm[i] = Math.max(-32767, Math.min(32767, Math.round(val * 16000)));
  }

  const headerSize = 44;
  const buffer = new ArrayBuffer(headerSize + pcm.byteLength);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcm.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, pcm.byteLength, true);
  new Uint8Array(buffer, headerSize).set(new Uint8Array(pcm.buffer));
  return new Blob([buffer], { type: "audio/wav" });
}

export function LocalLooperClient() {
  const engineRef = useRef<LocalStretchEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [audioInfo, setAudioInfo] = useState<LoadedLocalAudioInfo | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tempoPct, setTempoPct] = useState(100);
  const [positionSec, setPositionSec] = useState(0);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStartSec, setLoopStartSec] = useState(0);
  const [loopEndSec, setLoopEndSec] = useState(0);
  const [draggingOver, setDraggingOver] = useState(false);

  useEffect(() => {
    const unregister = registerAudioStopper("local-looper", () => {
      void engineRef.current?.pause();
    });
    return () => {
      unregister();
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  async function handleLoadBlobOrFile(file: File | Blob, name: string) {
    setErrorMsg(null);
    if (file.size > MAX_LOCAL_AUDIO_BYTES) {
      setErrorMsg(
        `File exceeds 50 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Trim or compress the track before loading.`
      );
      return;
    }

    setLoadingAudio(true);
    setIsPlaying(false);
    try {
      const engine = engineRef.current ?? new LocalStretchEngine();
      engineRef.current = engine;
      const info = await engine.loadFile(
        file,
        name,
        (pos) => {
          setPositionSec(pos);
        },
        (playing) => {
          setIsPlaying(playing);
        }
      );
      setAudioInfo(info);
      setPositionSec(0);
      setLoopStartSec(0);
      setLoopEndSec(info.durationSeconds);
      setLoopEnabled(false);
      await engine.setTempoPct(tempoPct);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not decode this audio file in the browser."
      );
    } finally {
      setLoadingAudio(false);
    }
  }

  async function handleTogglePlay() {
    const engine = engineRef.current;
    if (!engine || !audioInfo) return;
    setErrorMsg(null);
    try {
      if (isPlaying) {
        await engine.pause();
        setIsPlaying(false);
      } else {
        stopOtherAudio("local-looper");
        await engine.play(positionSec);
        setIsPlaying(true);
      }
    } catch (err) {
      setIsPlaying(false);
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to play local audio track."
      );
    }
  }

  async function handleTempoChange(nextPct: number) {
    const clamped = Math.max(25, Math.min(125, nextPct));
    setTempoPct(clamped);
    if (engineRef.current) {
      await engineRef.current.setTempoPct(clamped);
    }
  }

  async function updateLoop(enabled: boolean, startSec: number, endSec: number) {
    if (!audioInfo) return;
    const validStart = Math.max(0, Math.min(audioInfo.durationSeconds - 0.5, startSec));
    const validEnd = Math.max(validStart + 0.5, Math.min(audioInfo.durationSeconds, endSec));
    setLoopEnabled(enabled);
    setLoopStartSec(validStart);
    setLoopEndSec(validEnd);
    if (engineRef.current) {
      await engineRef.current.setLoop({
        enabled,
        startSec: validStart,
        endSec: validEnd,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href="/songs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline mb-1 min-h-[44px]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Song Library</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Local Audio Slow-Downer (25%–125%)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pitch-preserving MP3 / WAV slow-down &amp; A-B looper powered by Signalsmith Stretch AudioWorklet — 100% browser-local with zero uploads.
          </p>
        </div>
      </div>

      {/* File Dropzone & Demo Riff Loader */}
      <div
        data-testid="local-looper-dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingOver(true);
        }}
        onDragLeave={() => setDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDraggingOver(false);
          const f = e.dataTransfer.files[0];
          if (f) void handleLoadBlobOrFile(f, f.name);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center space-y-4 transition-colors ${
          draggingOver
            ? "border-brand-500 bg-brand-500/10"
            : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-900"
        }`}
      >
        <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-500/15 flex items-center justify-center">
          <FileAudio className="h-6 w-6 text-brand-700 dark:text-brand-400" />
        </div>
        <div className="space-y-1">
          <h2 className="font-bold text-base">
            {audioInfo ? `Loaded: ${audioInfo.fileName}` : "Drop an MP3, WAV, or M4A track from your device"}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {audioInfo
              ? `${formatClock(audioInfo.durationSeconds)} · ${audioInfo.sampleRate} Hz · Pitch locked at original key`
              : "Decodes straight inside Web Audio memory — nothing leaves your device."}
          </p>
        </div>

        <input
          ref={fileInputRef}
          id="local-audio-file-input"
          name="localAudioFile"
          aria-label="Choose local audio file"
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg"
          data-testid="local-audio-file-input"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void handleLoadBlobOrFile(f, f.name);
          }}
        />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={loadingAudio}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center gap-2"
          >
            <Upload className="h-4 w-4" />
            <span>{loadingAudio ? "Decoding Audio..." : "Choose Local Audio File"}</span>
          </button>

          <button
            type="button"
            data-testid="load-demo-wav-btn"
            disabled={loadingAudio}
            onClick={() =>
              void handleLoadBlobOrFile(
                buildBuiltInDemoWavBlob(),
                "Built-In Acoustic Riff Demo.wav"
              )
            }
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-sm font-semibold"
          >
            Load Sample Demo WAV
          </button>
        </div>

        {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
      </div>

      {/* Transport, Pitch-Locked Tempo & A-B Loop */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="local-looper-play-btn"
              disabled={!audioInfo}
              onClick={() => void handleTogglePlay()}
              className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-40 text-white text-sm font-bold flex items-center gap-2"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isPlaying ? "Pause" : "Play"}</span>
            </button>
            <button
              type="button"
              disabled={!audioInfo}
              onClick={() => {
                engineRef.current?.stop();
                setIsPlaying(false);
              }}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-sm font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </button>
          </div>

          <span className="font-mono text-sm text-slate-700 dark:text-slate-300">
            {formatClock(positionSec)} / {formatClock(audioInfo?.durationSeconds ?? 0)}
          </span>
        </div>

        {/* Scrubber */}
        <input
          id="local-looper-scrubber"
          name="localLooperScrubber"
          aria-label="Playback position"
          type="range"
          min={0}
          max={Math.max(1, audioInfo?.durationSeconds ?? 1)}
          step={0.05}
          disabled={!audioInfo}
          value={positionSec}
          onChange={(e) => void engineRef.current?.seek(Number(e.target.value))}
          className="w-full min-h-[44px] accent-brand-500"
        />

        {/* Pitch-Preserving Speed Control (25% – 125%) */}
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-sm font-bold">
                Speed: <span data-testid="local-looper-tempo-value">{tempoPct}%</span>
              </span>
              <span className="ml-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                Pitch Preserved (0 semitones)
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {[50, 75, 100, 125].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => void handleTempoChange(pct)}
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border text-xs font-bold ${
                    tempoPct === pct
                      ? "border-brand-500 bg-brand-500 text-white"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <input
            id="local-looper-tempo-slider"
            name="localLooperTempoPct"
            aria-label="Playback speed percentage"
            type="range"
            min={25}
            max={125}
            step={5}
            value={tempoPct}
            onChange={(e) => void handleTempoChange(Number(e.target.value))}
            className="w-full min-h-[44px] accent-brand-500"
          />
        </div>

        {/* A-B Section Loop Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={!audioInfo}
            onClick={() => void updateLoop(loopEnabled, positionSec, loopEndSec)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold"
          >
            Set Loop A ({formatClock(loopStartSec)})
          </button>

          <button
            type="button"
            disabled={!audioInfo}
            onClick={() => void updateLoop(loopEnabled, loopStartSec, positionSec)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold"
          >
            Set Loop B ({formatClock(loopEndSec)})
          </button>

          <button
            type="button"
            data-testid="local-looper-ab-toggle"
            disabled={!audioInfo}
            onClick={() => void updateLoop(!loopEnabled, loopStartSec, loopEndSec)}
            className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
              loopEnabled
                ? "border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                : "border-slate-300 dark:border-slate-700"
            }`}
          >
            <Repeat className="h-4 w-4" />
            <span>{loopEnabled ? "A-B Loop Active" : "Enable A-B Loop"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
