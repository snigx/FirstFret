"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Edit3,
  Music2,
  Pause,
  Play,
  Plus,
  Save,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  JamTrackEngine,
  type JamMixerState,
  type JamPlaybackState,
} from "@/audio/jam-engine";
import {
  playChordFrequencies,
  playPluckedFrequency,
} from "@/audio/sound-engine";
import { getChordVoicings, getVoicingSoundSpecs } from "@/core/chords/catalog";
import {
  DEFAULT_JAM_PRESETS,
  formatProgressionToChartText,
  generateCompingVoicing,
  generateWalkingBasslineForChord,
  getFretboardChordToneOverlays,
  groupProgressionIntoBars,
  parseJamChartText,
  type JamProgressionEntry,
  type JamStyle,
} from "@/core/jam/generator";
import {
  buildFretboardMatrix,
  SCALE_DEFINITIONS,
  type ScaleId,
} from "@/core/scales/fretboard";
import {
  TUNING_PRESETS,
  getDefaultTuningId,
  type InstrumentKey,
} from "@/core/tunings/presets";
import { useAppStore } from "@/store/useAppStore";
import { stopOtherAudio, registerAudioStopper } from "@/audio/audio-coordinator";
import { FullNeckFretboard } from "./FullNeckFretboard";

export interface JamPresetRecord {
  id: string;
  userId: string | null;
  title: string;
  style: JamStyle;
  instrument: InstrumentKey;
  bpm: number;
  timeSignature: string;
  progressionJson: JamProgressionEntry[];
  isPublic: boolean;
}

interface JamTrackClientProps {
  initialInstrument: InstrumentKey;
  initialTuningsByInstrument: Record<InstrumentKey, string>;
  initialPresets: JamPresetRecord[];
}

const STYLES: Array<{ id: JamStyle; label: string }> = [
  { id: "POP", label: "Pop / Rock" },
  { id: "BLUES", label: "12-Bar Blues" },
  { id: "JAZZ", label: "Jazz Swing" },
  { id: "ISLAND", label: "Bossa / Island" },
  { id: "FOLK", label: "Acoustic Folk" },
];

export function JamTrackClient({
  initialInstrument,
  initialTuningsByInstrument,
  initialPresets,
}: JamTrackClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const handedness = useAppStore((s) => s.handedness);
  const audioLatencyOffsetMs = useAppStore((s) => s.audioLatencyOffsetMs);

  const instrument: InstrumentKey = storeHydrated
    ? storeInstrument
    : initialInstrument;

  const [presets, setPresets] = useState<JamPresetRecord[]>(
    initialPresets.length > 0
      ? initialPresets
      : DEFAULT_JAM_PRESETS.map((p) => ({ ...p, userId: null }))
  );

  const instrumentPresets = useMemo(
    () => presets.filter((p) => p.instrument === instrument),
    [presets, instrument]
  );

  const firstPreset = instrumentPresets[0] ?? presets[0];

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    firstPreset?.id ?? ""
  );
  const [chartTitle, setChartTitle] = useState(
    firstPreset?.title ?? "Custom Progression"
  );
  const [style, setStyle] = useState<JamStyle>(firstPreset?.style ?? "POP");
  const [bpm, setBpm] = useState<number>(firstPreset?.bpm ?? 100);
  const [timeSignature, setTimeSignature] = useState<string>(
    firstPreset?.timeSignature ?? "4/4"
  );
  const [chartText, setChartText] = useState<string>(() =>
    formatProgressionToChartText(
      firstPreset?.progressionJson ?? DEFAULT_JAM_PRESETS[0].progressionJson
    )
  );

  const [tuningId, setTuningId] = useState<string>(
    initialTuningsByInstrument[instrument] ?? getDefaultTuningId(instrument)
  );
  const [backgroundScale, setBackgroundScale] = useState<ScaleId>(
    "minor pentatonic"
  );
  const [scaleRoot, setScaleRoot] = useState<string>("A");

  const [mixer, setMixer] = useState<JamMixerState>({
    drumsVolume: 0.78,
    drumsMuted: false,
    bassVolume: 0.85,
    bassMuted: false,
    keysVolume: 0.72,
    keysMuted: false,
  });

  const [playback, setPlayback] = useState<JamPlaybackState>({
    isPlaying: false,
    barIndex: 0,
    barNumber: 1,
    beatInBar: 0,
    slotIndex: 0,
    activeChord: firstPreset?.progressionJson[0]?.chord ?? "C",
  });

  const [saveTitle, setSaveTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const engineRef = useRef<JamTrackEngine | null>(null);
  const prevInstrumentRef = useRef<InstrumentKey>(instrument);

  const progression = useMemo(
    () => parseJamChartText(chartText, timeSignature),
    [chartText, timeSignature]
  );

  const bars = useMemo(
    () => groupProgressionIntoBars(progression),
    [progression]
  );

  const instrumentTunings = useMemo(
    () => TUNING_PRESETS.filter((t) => t.instrument === instrument),
    [instrument]
  );

  const applyPreset = React.useCallback((preset: JamPresetRecord) => {
    setSelectedPresetId(preset.id);
    setChartTitle(preset.title);
    setStyle(preset.style);
    setBpm(preset.bpm);
    setTimeSignature(preset.timeSignature);
    setChartText(formatProgressionToChartText(preset.progressionJson));
    const firstChord = preset.progressionJson[0]?.chord ?? "C";
    setPlayback((prev) => ({
      ...prev,
      isPlaying: false,
      barIndex: 0,
      barNumber: 1,
      beatInBar: 0,
      slotIndex: 0,
      activeChord: firstChord,
    }));
  }, []);

  // When switching between Guitar & Ukulele in header, switch tuning + first instrument preset
  useEffect(() => {
    if (prevInstrumentRef.current !== instrument) {
      prevInstrumentRef.current = instrument;
      engineRef.current?.stop();
      setTuningId(
        initialTuningsByInstrument[instrument] ?? getDefaultTuningId(instrument)
      );
      const nextDefault = presets.find((p) => p.instrument === instrument);
      if (nextDefault) {
        applyPreset(nextDefault);
      }
    }
  }, [instrument, initialTuningsByInstrument, presets, applyPreset]);

  useEffect(() => {
    const engine = engineRef.current ?? new JamTrackEngine();
    engineRef.current = engine;
    engine.setConfig({
      progression,
      bpm,
      timeSignature,
      style,
      visualOffsetMs: audioLatencyOffsetMs,
    });
  }, [progression, bpm, timeSignature, style, audioLatencyOffsetMs]);

  useEffect(() => {
    engineRef.current?.setMixer(mixer);
  }, [mixer]);

  useEffect(() => {
    const unregister = registerAudioStopper("jam-track", () => {
      engineRef.current?.stop();
      setPlayback((p) => ({ ...p, isPlaying: false }));
    });
    return () => {
      unregister();
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  // Sync inactive displayed chord when chart edited while stopped
  const displayedActiveChord = playback.isPlaying
    ? playback.activeChord
    : progression[playback.slotIndex]?.chord ?? progression[0]?.chord ?? "C";

  // Infer scale root nicely from first chord root if not manually changed
  const firstChordRoot = useMemo(() => {
    const raw = (progression[0]?.chord ?? "C").trim();
    const match = /^([A-G][#b]?)/.exec(raw);
    return match?.[1] ?? "C";
  }, [progression]);

  useEffect(() => {
    setScaleRoot(firstChordRoot);
  }, [firstChordRoot]);

  const fretboardMatrix = useMemo(
    () =>
      buildFretboardMatrix({
        instrument,
        tuningId,
        root: scaleRoot,
        scaleId: backgroundScale,
        fretCount: 15,
      }),
    [instrument, tuningId, scaleRoot, backgroundScale]
  );

  const chordToneOverlays = useMemo(
    () => getFretboardChordToneOverlays(displayedActiveChord, fretboardMatrix),
    [displayedActiveChord, fretboardMatrix]
  );

  const activeChordTheory = useMemo(() => {
    const comp = generateCompingVoicing(displayedActiveChord);
    const bass = generateWalkingBasslineForChord({
      chordSymbol: displayedActiveChord,
      nextChordSymbol: progression[(playback.slotIndex + 1) % progression.length]?.chord,
      beats: Number.parseInt(timeSignature.split("/")[0] ?? "4", 10) || 4,
      style,
    });
    return {
      compNames: comp.noteNames.join(" – "),
      bassLine: bass.map((n) => `${n.noteName.replace(/\d+$/, "")}(${n.role})`).join(" → "),
    };
  }, [displayedActiveChord, progression, playback.slotIndex, timeSignature, style]);

  async function handleTogglePlay() {
    const engine = engineRef.current ?? new JamTrackEngine();
    engineRef.current = engine;

    if (playback.isPlaying) {
      engine.stop();
      setPlayback((p) => ({ ...p, isPlaying: false }));
      return;
    }

    stopOtherAudio("jam-track");
    engine.setConfig({
      progression,
      bpm,
      timeSignature,
      style,
      visualOffsetMs: audioLatencyOffsetMs,
    });
    engine.setMixer(mixer);
    await engine.start((nextState) => {
      setPlayback(nextState);
    });
  }

  async function handleHearActiveChord() {
    const voicings = getChordVoicings(displayedActiveChord, instrument, tuningId);
    if (voicings[0]) {
      const specs = getVoicingSoundSpecs(voicings[0]);
      await playChordFrequencies(
        specs.map((s) => s.frequencyHz),
        { instrument, mode: "strum" }
      );
      return;
    }
    const comp = generateCompingVoicing(displayedActiveChord);
    await playChordFrequencies(comp.frequenciesHz, {
      instrument,
      mode: "strum",
    });
  }

  async function handleSaveCustomPreset(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const title = (saveTitle.trim() || `${chartTitle} (Custom)`).slice(0, 95);
    setSaving(true);
    setSaveMessage(null);

    try {
      const res = await fetch("/api/jam/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          style,
          instrument,
          bpm,
          timeSignature,
          progressionJson: progression,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        preset?: JamPresetRecord;
        error?: string;
      } | null;
      if (!res.ok || !data?.preset) {
        setSaveMessage({
          ok: false,
          text: data?.error ?? "Failed to save progression.",
        });
        return;
      }
      setPresets((prev) => [...prev, data.preset!]);
      setSelectedPresetId(data.preset.id);
      setChartTitle(data.preset.title);
      setSaveTitle("");
      setSaveMessage({
        ok: true,
        text: `Saved "${data.preset.title}" to your Jam Charts.`,
      });
    } catch {
      setSaveMessage({
        ok: false,
        text: "Network error while saving progression.",
      });
    } finally {
      setSaving(false);
    }
  }

  const beatsPerBarNum =
    Number.parseInt(timeSignature.split("/")[0] ?? "4", 10) || 4;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Interactive Jam Tracks
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            iReal-style backing band synced in real time with Chord-Tone Fretboard targeting ({instrument === "GUITAR" ? "Guitar" : "Ukulele"}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="jam-play-toggle"
            onClick={() => void handleTogglePlay()}
            className={`min-h-[44px] px-5 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors ${
              playback.isPlaying
                ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
                : "bg-brand-500 hover:bg-brand-600 text-white"
            }`}
          >
            {playback.isPlaying ? (
              <>
                <Pause className="h-4 w-4" />
                <span>Stop Jam</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Play Jam Track</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleHearActiveChord()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-sm font-semibold flex items-center gap-2"
          >
            <Volume2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <span>Hear {displayedActiveChord}</span>
          </button>
        </div>
      </div>

      {/* Presets & Transport Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Music2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <span>Chord Chart Progression</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {instrumentPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`jam-preset-${p.id}`}
                  onClick={() => applyPreset(p)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    selectedPresetId === p.id
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-300"
                      : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>
          </div>

          {/* Live Highlighted Bar Grid */}
          <div
            data-testid="jam-bar-grid"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
          >
            {bars.map((bar, bIdx) => {
              const isCurrentBar = playback.barIndex === bIdx;
              return (
                <div
                  key={bar.barNumber}
                  data-testid={`jam-bar-${bar.barNumber}`}
                  data-active={isCurrentBar ? "true" : "false"}
                  className={`rounded-xl border p-3 transition-colors ${
                    isCurrentBar
                      ? "border-brand-500 bg-brand-500/15 ring-2 ring-brand-500/40"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1">
                    <span>Bar {bar.barNumber}</span>
                    {isCurrentBar && playback.isPlaying && (
                      <span className="font-mono font-bold text-brand-700 dark:text-brand-400">
                        Beat {playback.beatInBar + 1}/{beatsPerBarNum}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {bar.slots.map((slot, sIdx) => {
                      const isActiveSlot =
                        isCurrentBar &&
                        slot.chord === displayedActiveChord &&
                        playback.beatInBar >= slot.startBeatInBar &&
                        playback.beatInBar < slot.startBeatInBar + slot.beats;
                      return (
                        <span
                          key={`${bar.barNumber}-${sIdx}`}
                          className={`text-lg font-bold ${
                            isActiveSlot
                              ? "text-brand-700 dark:text-brand-400"
                              : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {slot.chord}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Editable Chart Input */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label
              htmlFor="jam-chart-editor"
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Bars (separate bars with | and repeats with %)</span>
            </label>
            <input
              id="jam-chart-editor"
              name="jamChartEditor"
              data-testid="jam-chart-input"
              type="text"
              value={chartText}
              onChange={(e) => setChartText(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm font-mono"
              placeholder="G | D | Em | C"
            />
          </div>

          {/* Save Custom Chart */}
          <form
            onSubmit={handleSaveCustomPreset}
            className="flex flex-col sm:flex-row gap-2 pt-1"
          >
            <input
              id="jam-save-title"
              name="jamSaveTitle"
              aria-label="Save chart title"
              type="text"
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              placeholder="Save chart title (e.g. My Blues Turnaround)"
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
            />
            <button
              type="submit"
              data-testid="save-jam-preset-btn"
              disabled={saving}
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              {saving ? (
                <span>Saving...</span>
              ) : (
                <>
                  <Save className="h-4 w-4 text-brand-400" />
                  <span>Save Chart</span>
                </>
              )}
            </button>
          </form>
          {saveMessage && (
            <p
              role={saveMessage.ok ? "status" : "alert"}
              className={`text-xs font-medium ${
                saveMessage.ok
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-red-700 dark:text-red-400"
              }`}
            >
              {saveMessage.text}
            </p>
          )}
        </div>

        {/* Backing Band Controls + Mixer */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold">Band Style &amp; Tempo</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Walking bassline + shell comping voice-led automatically via Tonal.
            </p>
          </div>

          <div className="space-y-3">
            <label htmlFor="jam-groove-style" className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Groove Style
              </span>
              <select
                id="jam-groove-style"
                name="jamGrooveStyle"
                value={style}
                onChange={(e) => setStyle(e.target.value as JamStyle)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
              >
                {STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label htmlFor="jam-tempo-slider" className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Tempo: {bpm} BPM
                </span>
                <input
                  id="jam-tempo-slider"
                  name="jamTempoBpm"
                  type="range"
                  min={45}
                  max={210}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="w-full min-h-[44px] accent-brand-500"
                />
              </label>

              <label htmlFor="jam-time-signature" className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Time Sig
                </span>
                <select
                  id="jam-time-signature"
                  name="jamTimeSignature"
                  value={timeSignature}
                  onChange={(e) => setTimeSignature(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
                >
                  <option value="4/4">4/4</option>
                  <option value="3/4">3/4 Waltz</option>
                </select>
              </label>
            </div>
          </div>

          {/* Track Mixer */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Backing Mixer
            </h3>

            {(
              [
                {
                  key: "drums",
                  label: "Drums",
                  volKey: "drumsVolume",
                  muteKey: "drumsMuted",
                },
                {
                  key: "bass",
                  label: "Walking Bass",
                  volKey: "bassVolume",
                  muteKey: "bassMuted",
                },
                {
                  key: "keys",
                  label: "Shell Keys",
                  volKey: "keysVolume",
                  muteKey: "keysMuted",
                },
              ] as const
            ).map((track) => {
              const muted = mixer[track.muteKey];
              const vol = mixer[track.volKey];
              return (
                <div key={track.key} className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={`${muted ? "Unmute" : "Mute"} ${track.label}`}
                    onClick={() =>
                      setMixer((m) => ({
                        ...m,
                        [track.muteKey]: !m[track.muteKey],
                      }))
                    }
                    className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center ${
                      muted
                        ? "border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-400"
                        : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {muted ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between text-xs mb-0.5">
                      <label
                        htmlFor={`jam-mixer-${track.key}`}
                        className="font-semibold"
                      >
                        {track.label}
                      </label>
                      <span className="text-slate-600 dark:text-slate-400">
                        {muted ? "Muted" : `${Math.round(vol * 100)}%`}
                      </span>
                    </div>
                    <input
                      id={`jam-mixer-${track.key}`}
                      name={`jamMixer_${track.key}`}
                      aria-label={`${track.label} volume`}
                      aria-valuetext={muted ? "Muted" : `${Math.round(vol * 100)}%`}
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(vol * 100)}
                      onChange={(e) =>
                        setMixer((m) => ({
                          ...m,
                          [track.volKey]: Number(e.target.value) / 100,
                        }))
                      }
                      className="w-full min-h-[44px] accent-brand-500"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Chord-Tone Fretboard Targeting */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                Active Chord Target
              </span>
              <span
                data-testid="jam-active-chord-badge"
                className="px-3 py-1 rounded-full bg-brand-500 text-white text-sm font-bold"
              >
                {displayedActiveChord}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Walking bassline: <span className="font-mono text-slate-900 dark:text-slate-200">{activeChordTheory.bassLine}</span> · Comping shell: <span className="font-mono text-slate-900 dark:text-slate-200">{activeChordTheory.compNames}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              id="jam-fretboard-tuning"
              name="jamFretboardTuning"
              aria-label="Fretboard Tuning"
              value={tuningId}
              onChange={(e) => setTuningId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
            >
              {instrumentTunings.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              id="jam-context-scale"
              name="jamContextScale"
              aria-label="Context Scale Overlay"
              value={backgroundScale}
              onChange={(e) => setBackgroundScale(e.target.value as ScaleId)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
            >
              {SCALE_DEFINITIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  Backdrop: {s.label} ({scaleRoot})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#f97316]" /> Root (R)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#10b981]" /> 3rd (3 / ♭3)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#3b82f6]" /> 5th (5)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#a855f7]" /> 7th / Ext (♭7 / 7)
          </span>
          <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1">
            <Plus className="h-3 w-3" /> Tap any fret dot to audition note
          </span>
        </div>

        <FullNeckFretboard
          matrix={fretboardMatrix}
          displayMode="notes"
          leftHanded={handedness === "LEFT"}
          highlightedChordTones={chordToneOverlays}
          onFretClick={(cell) =>
            void playPluckedFrequency(cell.frequencyHz, { instrument })
          }
        />
      </section>
    </div>
  );
}
