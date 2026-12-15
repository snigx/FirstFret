"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Flame,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Timer,
  Volume2,
} from "lucide-react";
import {
  CHORD_ROOTS,
  getChordVoicings,
  getVoicingSoundSpecs,
} from "@/core/chords/catalog";
import {
  OMC_PRESET_PAIRS,
  computeOmcBadge,
  computeRemainingTimerSeconds,
  type DailyRoutineBlock,
  type DailyRoutinePlan,
  type RoutineDurationMinutes,
} from "@/core/practice/routine";
import {
  buildFretboardMatrix,
  SCALE_DEFINITIONS,
  type ScaleId,
} from "@/core/scales/fretboard";
import { centsBetween } from "@/core/dsp";
import {
  getDefaultTuningId,
  type InstrumentKey,
} from "@/core/tunings/presets";
import { playPluckedFrequency } from "@/audio/sound-engine";
import { MetronomeEngine } from "@/audio/metronome-engine";
import { registerAudioStopper, stopOtherAudio } from "@/audio/audio-coordinator";
import { useAppStore } from "@/store/useAppStore";
import { ChordDiagram } from "./ChordDiagram";
import { ChordTransitionCard } from "./ChordTransitionCard";
import { FullNeckFretboard } from "./FullNeckFretboard";
import { RhythmTrainerClient } from "./RhythmTrainerClient";
import { ChordChromagramDrill } from "./ChordChromagramDrill";

type PracticeTab =
  | "routine"
  | "omc"
  | "chord-perfect"
  | "scale-runner"
  | "rhythm"
  | "chord-chroma";

interface SrsCardItem {
  id: string;
  cardType: "CHORD_PAIR" | "SCALE" | "SONG" | "RHYTHM";
  itemKey: string;
  displayName: string;
  dueAt: string;
  scheduledDays: number;
  reps: number;
  isDue: boolean;
  retrievabilityPct: number;
}

interface DrillHistoryItem {
  id: string;
  score: number;
  recordedAt: string;
}

interface PracticeClientProps {
  initialInstrument: InstrumentKey;
  initialTuningId: string;
  initialTuningsByInstrument?: Partial<Record<InstrumentKey, string>>;
  initialRoutine: DailyRoutinePlan;
  initialStreak: {
    currentStreakDays: number;
    longestStreakDays: number;
    streakFreezeAvailable: number;
  };
  initialTab?: PracticeTab;
  initialChords?: string[];
  initialZenMode?: boolean;
  initialSrsCards?: SrsCardItem[];
  initialSrsAvgRetention?: number;
  initialOmcHistory?: DrillHistoryItem[];
  initialOmcBest?: number;
}

const PRESET_PAIRS = OMC_PRESET_PAIRS;

const ALL_SELECTABLE_CHORDS = [
  "C",
  "Cm",
  "C7",
  "D",
  "Dm",
  "D7",
  "E",
  "Em",
  "E7",
  "F",
  "Fmaj7",
  "G",
  "G7",
  "A",
  "Am",
  "A7",
  "Bb",
  "Bm",
];

function TrendSparkline({ records }: { records: DrillHistoryItem[] }) {
  if (records.length === 0) return null;
  const ordered = [...records].reverse().slice(-12);
  const maxVal = Math.max(30, ...ordered.map((r) => r.score));
  const width = 240;
  const height = 56;
  const stepX = ordered.length > 1 ? width / (ordered.length - 1) : width;

  const points = ordered
    .map((r, i) => {
      const x = ordered.length > 1 ? i * stepX : width / 2;
      const y = height - 6 - ((r.score / maxVal) * (height - 14));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-14" aria-label="Drill progress sparkline">
      <polyline
        fill="none"
        stroke="#f97316"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {ordered.map((r, i) => {
        const x = ordered.length > 1 ? i * stepX : width / 2;
        const y = height - 6 - ((r.score / maxVal) * (height - 14));
        return <circle key={r.id} cx={x} cy={y} r="3.5" fill="#fb923c" />;
      })}
    </svg>
  );
}

export function PracticeClient({
  initialInstrument,
  initialTuningId,
  initialTuningsByInstrument,
  initialRoutine,
  initialStreak,
  initialTab = "routine",
  initialChords,
  initialZenMode = false,
  initialSrsCards,
  initialSrsAvgRetention,
  initialOmcHistory,
  initialOmcBest,
}: PracticeClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const storeZenMode = useAppStore((s) => s.zenMode);
  const handedness = useAppStore((s) => s.handedness);
  const noMicMode = useAppStore((s) => s.noMicMode);
  const audioLatencyOffsetMs = useAppStore((s) => s.audioLatencyOffsetMs);
  const zenMode = storeHydrated ? storeZenMode : initialZenMode;

  const instrument = storeHydrated ? storeInstrument : initialInstrument;
  const activeTuningId =
    initialTuningsByInstrument?.[instrument] ??
    (instrument === initialInstrument
      ? initialTuningId
      : getDefaultTuningId(instrument));
  const isLeftHanded = handedness === "LEFT";

  const [tab, setTab] = useState<PracticeTab>(initialTab);
  const [hydrated, setHydrated] = useState(false);
  const [ukeNudgeDismissed, setUkeNudgeDismissed] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);
  const [durationMinutes, setDurationMinutes] = useState<RoutineDurationMinutes>(
    initialRoutine.totalMinutes
  );
  const [routine, setRoutine] = useState<DailyRoutinePlan>(initialRoutine);
  const [streak, setStreak] = useState(initialStreak);
  const [srsCards, setSrsCards] = useState<SrsCardItem[]>(initialSrsCards ?? []);
  const [srsAvgRetention, setSrsAvgRetention] = useState<number>(
    initialSrsAvgRetention ?? 100
  );
  const [srsSavingKey, setSrsSavingKey] = useState<string | null>(null);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  // Routine Session Runner state
  const [runnerActive, setRunnerActive] = useState(false);
  const [runnerPaused, setRunnerPaused] = useState(false);
  const [completingSession, setCompletingSession] = useState(false);
  const [blockIndex, setBlockIndex] = useState(0);
  const [blockRemainingSec, setBlockRemainingSec] = useState(
    initialRoutine.blocks[0]?.durationSeconds ?? 120
  );
  const routineEndMsRef = useRef<number | null>(null);
  const [sessionCompletedMsg, setSessionCompletedMsg] = useState<string | null>(null);

  // OMC & Perfect Fast state
  const [omcChords, setOmcChords] = useState<string[]>(
    initialChords && initialChords.length >= 2
      ? initialChords
      : PRESET_PAIRS[instrument][0]
  );
  const [omcMode, setOmcMode] = useState<"OMC" | "PERFECT_FAST">("OMC");
  const [perfectFastBpm, setPerfectFastBpm] = useState(80);
  const [omcRunning, setOmcRunning] = useState(false);
  const [omcSecondsLeft, setOmcSecondsLeft] = useState(60);
  const [omcCount, setOmcCount] = useState(0);
  const [omcActiveChordIdx, setOmcActiveChordIdx] = useState(0);
  const [omcSaving, setOmcSaving] = useState(false);
  const [omcResultMsg, setOmcResultMsg] = useState<string | null>(null);
  const [omcHistory, setOmcHistory] = useState<DrillHistoryItem[]>(
    initialOmcHistory ?? []
  );
  const [omcBest, setOmcBest] = useState<number>(initialOmcBest ?? 0);

  const omcCountRef = useRef(0);
  omcCountRef.current = omcCount;
  const omcEndTimeMsRef = useRef<number | null>(null);
  const omcTimerDoneRef = useRef(false);
  const pfEngineRef = useRef<MetronomeEngine | null>(null);
  const pfDownbeatSeenRef = useRef(false);

  // Chord Perfect state
  const [cpChord, setCpChord] = useState<string>(
    instrument === "UKULELE" ? "C" : "G"
  );
  const [cpStringIdx, setCpStringIdx] = useState<number>(0);
  const [cpPlaying, setCpPlaying] = useState(false);
  const [cpCleanStrings, setCpCleanStrings] = useState<number[]>([]);
  const [cpMicActive, setCpMicActive] = useState(false);
  const [cpMicError, setCpMicError] = useState<string | null>(null);
  const cpWorkletRef = useRef<AudioWorkletNode | null>(null);
  const cpStreamRef = useRef<MediaStream | null>(null);
  const cpCtxRef = useRef<AudioContext | null>(null);
  const isMountedRef = useRef(true);
  const cpMicSeqRef = useRef(0);

  // Scale Runner state
  const [srMode, setSrMode] = useState<"spider" | "scale">("spider");
  const [srRoot, setSrRoot] = useState("C");
  const [srScaleId, setSrScaleId] = useState<ScaleId>("minor pentatonic");
  const [srBpm, setSrBpm] = useState(70);
  const [srRunning, setSrRunning] = useState(false);
  const [srStepIdx, setSrStepIdx] = useState(0);

  const stopCpMic = useCallback(() => {
    cpMicSeqRef.current += 1;
    cpWorkletRef.current?.port.close();
    cpWorkletRef.current?.disconnect();
    cpWorkletRef.current = null;
    cpStreamRef.current?.getTracks().forEach((t) => t.stop());
    cpStreamRef.current = null;
    if (cpCtxRef.current) {
      void cpCtxRef.current.close().catch(() => {});
      cpCtxRef.current = null;
    }
    if (isMountedRef.current) {
      setCpMicActive(false);
    }
  }, []);

  const prevInstrumentRef = useRef(instrument);
  useEffect(() => {
    if (prevInstrumentRef.current !== instrument) {
      prevInstrumentRef.current = instrument;
      setOmcChords(PRESET_PAIRS[instrument][0]);
      setOmcCount(0);
      omcCountRef.current = 0;
      setOmcRunning(false);
      setOmcActiveChordIdx(0);
      setOmcResultMsg(null);
      setCpPlaying(false);
      setCpStringIdx(0);
      setCpCleanStrings([]);
      stopCpMic();
      setCpChord(instrument === "UKULELE" ? "C" : "G");
    }
  }, [instrument, stopCpMic]);

  const targetKey = omcChords.join("-");
  const loadedDailyKeyRef = useRef<string>(
    `${initialInstrument}:${initialRoutine.totalMinutes}`
  );
  const loadedSrsInstRef = useRef<InstrumentKey | null>(
    initialSrsCards !== undefined ? initialInstrument : null
  );
  const loadedOmcKeyRef = useRef<string | null>(
    initialOmcHistory !== undefined
      ? `${initialInstrument}:OMC:${(
          initialChords && initialChords.length >= 2
            ? initialChords
            : PRESET_PAIRS[initialInstrument][0]
        ).join("-")}`
      : null
  );

  // Stop active playback / drills when switching tabs
  const prevTabRef = useRef<PracticeTab>(tab);
  useEffect(() => {
    if (prevTabRef.current !== tab) {
      prevTabRef.current = tab;
      setSrRunning(false);
      setCpPlaying(false);
      setOmcRunning(false);
      pfEngineRef.current?.stop();
      stopCpMic();
    }
  }, [tab, stopCpMic]);

  const displayFocusSummary = React.useMemo(() => {
    if (!routine.focusSummary.includes("spaced-repetition review")) {
      return routine.focusSummary;
    }
    const dueCount = srsCards.filter((c) => c.isDue).length;
    const [, ...rest] = routine.focusSummary.split(" · ");
    const tail = rest.length > 0 ? ` · ${rest.join(" · ")}` : "";
    if (dueCount === 0) {
      return `All spaced-repetition reviews complete${tail}`;
    }
    return `${dueCount} spaced-repetition review${dueCount === 1 ? "" : "s"} due${tail}`;
  }, [routine.focusSummary, srsCards]);

  // Register cross-page audio coordinator stopper
  useEffect(() => {
    const unregister = registerAudioStopper("practice-page", () => {
      pfEngineRef.current?.stop();
      srEngineRef.current?.stop();
      if (isMountedRef.current) {
        setOmcRunning(false);
        setSrRunning(false);
        setCpPlaying(false);
      }
    });
    return unregister;
  }, []);

  // Refresh routine when instrument or duration changes
  useEffect(() => {
    const nextKey = `${instrument}:${durationMinutes}`;
    if (loadedDailyKeyRef.current === nextKey) return;
    loadedDailyKeyRef.current = nextKey;

    let active = true;
    fetch(`/api/practice/daily?instrument=${instrument}&duration=${durationMinutes}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.routine) {
          setRoutine(data.routine);
          if (data.streak) setStreak(data.streak);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [instrument, durationMinutes]);

  const fetchSrsDue = useCallback(async () => {
    try {
      const res = await fetch(`/api/srs/due?instrument=${instrument}`);
      if (res.ok) {
        const data = (await res.json()) as {
          dueCards: SrsCardItem[];
          allCards: SrsCardItem[];
          averageRetrievabilityPct: number;
        };
        setSrsCards(data.dueCards.length > 0 ? data.dueCards : data.allCards.slice(0, 4));
        setSrsAvgRetention(data.averageRetrievabilityPct);
      }
    } catch {
      // Ignore offline
    }
  }, [instrument]);

  useEffect(() => {
    if (loadedSrsInstRef.current === instrument) return;
    loadedSrsInstRef.current = instrument;
    void fetchSrsDue();
  }, [instrument, fetchSrsDue]);

  async function submitSrsRating(
    card: SrsCardItem,
    manualRating: 1 | 2 | 3 | 4
  ) {
    setPracticeError(null);
    setSrsSavingKey(card.itemKey);
    try {
      const res = await fetch("/api/srs/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          cardType: card.cardType,
          itemKey: card.itemKey,
          displayName: card.displayName,
          manualRating,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setPracticeError(body?.error ?? "Unable to save spaced-repetition rating.");
        return;
      }
      await fetchSrsDue();
    } catch {
      setPracticeError("Network error while saving spaced-repetition rating.");
    } finally {
      setSrsSavingKey(null);
    }
  }

  // Fetch OMC history when chord pair changes
  const fetchOmcHistory = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/drills/records?instrument=${instrument}&drillType=${omcMode}&targetKey=${encodeURIComponent(
          targetKey
        )}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          records: DrillHistoryItem[];
          personalBest: number;
        };
        setOmcHistory(data.records);
        setOmcBest(data.personalBest);
      }
    } catch {
      // Ignore offline
    }
  }, [instrument, omcMode, targetKey]);

  useEffect(() => {
    const key = `${instrument}:${omcMode}:${targetKey}`;
    if (loadedOmcKeyRef.current === key) return;
    loadedOmcKeyRef.current = key;
    void fetchOmcHistory();
  }, [instrument, omcMode, targetKey, fetchOmcHistory]);

  // Drift-free wall-clock routine countdown timer
  useEffect(() => {
    if (!runnerActive || runnerPaused) {
      routineEndMsRef.current = null;
      return;
    }
    routineEndMsRef.current = Date.now() + blockRemainingSec * 1000;
    const id = setInterval(() => {
      const endMs = routineEndMsRef.current ?? Date.now();
      const remaining = computeRemainingTimerSeconds(endMs, Date.now());
      if (remaining <= 0) {
        if (blockIndex + 1 < routine.blocks.length) {
          const nextIdx = blockIndex + 1;
          const nextDur = routine.blocks[nextIdx].durationSeconds;
          routineEndMsRef.current = Date.now() + nextDur * 1000;
          setBlockIndex(nextIdx);
          setBlockRemainingSec(nextDur);
        } else {
          setBlockRemainingSec(0);
          clearInterval(id);
        }
        return;
      }
      setBlockRemainingSec(remaining);
    }, 250);
    return () => clearInterval(id);
    // Intentionally omit blockRemainingSec so state updates don't reset end timestamp
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runnerActive, runnerPaused, blockIndex, routine.blocks]);

  async function completeRoutineSession() {
    if (completingSession) return;
    setPracticeError(null);
    setCompletingSession(true);
    try {
      const totalCompletedSec = routine.blocks.reduce(
        (acc, b) => acc + b.durationSeconds,
        0
      );
      const res = await fetch("/api/practice/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          durationSeconds: Math.max(60, totalCompletedSec),
          blocksCompleted: routine.blocks.map((b) => ({
            type: b.type,
            title: b.title,
            durationSeconds: b.durationSeconds,
          })),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setPracticeError(body?.error ?? "Unable to save practice session.");
        return;
      }
      const data = await res.json();
      setStreak({
        currentStreakDays: data.settings.currentStreakDays,
        longestStreakDays: data.settings.longestStreakDays,
        streakFreezeAvailable: data.settings.streakFreezeAvailable,
      });
      setSessionCompletedMsg(
        zenMode
          ? "Practice session logged!"
          : `Session logged! Streak: ${data.settings.currentStreakDays} day${
              data.settings.currentStreakDays === 1 ? "" : "s"
            }.${data.streakMeta?.earnedFreeze ? " +1 Rest Day Shield earned!" : ""}`
      );
      setRunnerActive(false);
    } catch {
      setPracticeError("Network error while saving practice session.");
    } finally {
      setCompletingSession(false);
    }
  }

  // OMC save handler
  const saveOmcResult = useCallback(
    async (finalScore: number) => {
      setOmcRunning(false);
      pfEngineRef.current?.stop();
      setOmcSaving(true);
      setOmcResultMsg(null);
      setPracticeError(null);
      try {
        const res = await fetch("/api/drills/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instrument,
            drillType: omcMode,
            targetKey,
            score: finalScore,
            bpm: omcMode === "PERFECT_FAST" ? perfectFastBpm : undefined,
          }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          setPracticeError(body?.error ?? "Unable to save drill score right now.");
          return;
        }
        const data = (await res.json()) as { personalBest: number };
        const badge = computeOmcBadge(finalScore);
        setOmcBest(data.personalBest);
        setOmcResultMsg(
          zenMode
            ? `Saved ${finalScore} changes/min`
            : `Saved ${finalScore} changes/min${
                badge ? ` (${badge} Badge!)` : ""
              } · Personal Best: ${data.personalBest}`
        );
        await fetchOmcHistory();
        void fetch("/api/srs/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instrument,
            cardType: "CHORD_PAIR",
            itemKey: targetKey,
            displayName: `Chord Switch: ${omcChords.join(" ↔ ")}`,
            accuracyPct: Math.min(100, Math.round((finalScore / 50) * 100)),
          }),
        }).catch(() => {});
      } catch {
        setPracticeError("Network error while saving drill score.");
      } finally {
        setOmcSaving(false);
      }
    },
    [instrument, omcMode, omcChords, perfectFastBpm, targetKey, fetchOmcHistory, zenMode]
  );

  // Drift-free OMC 60s countdown timer (does NOT reset when omcCount changes)
  useEffect(() => {
    if (!omcRunning) return;
    if (omcEndTimeMsRef.current === null) {
      omcEndTimeMsRef.current = Date.now() + omcSecondsLeft * 1000;
    }
    const id = setInterval(() => {
      const endMs = omcEndTimeMsRef.current ?? Date.now();
      const remaining = computeRemainingTimerSeconds(endMs, Date.now());
      setOmcSecondsLeft(remaining);
      if (remaining <= 0 && !omcTimerDoneRef.current) {
        omcTimerDoneRef.current = true;
        clearInterval(id);
        void saveOmcResult(omcCountRef.current);
      }
    }, 250);
    return () => clearInterval(id);
    // Intentionally omit omcSecondsLeft & omcCount so rapid Spacebar taps never reset the timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [omcRunning, saveOmcResult]);

  // Dedicated MetronomeEngine pacing for "Perfect Fast" mode (advances active chord on Beat 1)
  useEffect(() => {
    return () => {
      pfEngineRef.current?.destroy();
      pfEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!omcRunning || omcMode !== "PERFECT_FAST") {
      pfEngineRef.current?.stop();
      return;
    }
    stopOtherAudio("practice-page");
    if (!pfEngineRef.current) {
      pfEngineRef.current = new MetronomeEngine();
    }
    pfDownbeatSeenRef.current = false;
    const engine = pfEngineRef.current;
    engine.setVisualCallback((ev) => {
      if (ev.subIndex !== 0 || ev.beatIndex !== 0) return;
      if (!pfDownbeatSeenRef.current) {
        pfDownbeatSeenRef.current = true;
        return;
      }
      setOmcActiveChordIdx((idx) => (idx + 1) % omcChords.length);
      setOmcCount((c) => {
        const next = c + 1;
        omcCountRef.current = next;
        return next;
      });
    });
    void engine.start({
      bpm: perfectFastBpm,
      timeSignature: "4/4",
      subdivision: "quarter",
      groove: "click",
      visualOffsetMs: audioLatencyOffsetMs,
    });
    return () => {
      engine.stop();
    };
  }, [omcRunning, omcMode, omcChords.length, perfectFastBpm, audioLatencyOffsetMs]);

  useEffect(() => {
    if (omcRunning && omcMode === "PERFECT_FAST") {
      pfEngineRef.current?.setConfig({
        bpm: perfectFastBpm,
        visualOffsetMs: audioLatencyOffsetMs,
      });
    }
  }, [omcRunning, omcMode, perfectFastBpm, audioLatencyOffsetMs]);

  // Spacebar shortcut for OMC counting
  const incrementOmcCount = useCallback(() => {
    if (!omcRunning) return;
    setOmcCount((c) => {
      const next = c + 1;
      omcCountRef.current = next;
      return next;
    });
    setOmcActiveChordIdx((idx) => (idx + 1) % omcChords.length);
  }, [omcRunning, omcChords.length]);

  useEffect(() => {
    if (tab !== "omc") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
        e.preventDefault();
        incrementOmcCount();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, incrementOmcCount]);

  // Chord Perfect voicing + sound specs
  const cpVoicing = useMemo(
    () => getChordVoicings(cpChord, instrument, activeTuningId)[0],
    [cpChord, instrument, activeTuningId]
  );
  const cpSoundSpecs = useMemo(
    () => (cpVoicing ? getVoicingSoundSpecs(cpVoicing) : []),
    [cpVoicing]
  );
  const cpSoundSpecsRef = useRef(cpSoundSpecs);
  cpSoundSpecsRef.current = cpSoundSpecs;
  const cpStringIdxRef = useRef(cpStringIdx);
  cpStringIdxRef.current = cpStringIdx;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopCpMic();
    };
  }, [stopCpMic]);

  // Chord Perfect 50 BPM string-by-string isolator
  useEffect(() => {
    if (!cpPlaying || cpSoundSpecs.length === 0) return;
    const spec = cpSoundSpecs[cpStringIdx];
    if (spec?.frequencyHz) {
      void playPluckedFrequency(spec.frequencyHz, { instrument, durationSec: 1.1 });
    }
    const id = setTimeout(() => {
      setCpStringIdx((idx) => (idx + 1) % cpSoundSpecs.length);
    }, 1200);
    return () => clearTimeout(id);
  }, [cpPlaying, cpStringIdx, cpSoundSpecs, instrument]);

  async function toggleChordPerfectMic() {
    setCpMicError(null);
    if (cpMicActive) {
      stopCpMic();
      return;
    }
    if (noMicMode) {
      setCpMicError("No-Mic Mode is active in Settings. Turn it off to verify strings with your microphone.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCpMicError("Microphone capture is unavailable in this browser. Tap each string on the right to compare by ear.");
      return;
    }

    const seq = ++cpMicSeqRef.current;
    const isStale = () => !isMountedRef.current || cpMicSeqRef.current !== seq;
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
        const expected = cpSoundSpecsRef.current[cpStringIdxRef.current];
        if (!expected?.frequencyHz) return;
        if (Math.abs(centsBetween(ev.data.frequencyHz, expected.frequencyHz)) <= 35) {
          setCpCleanStrings((prev) =>
            prev.includes(expected.stringNumber)
              ? prev
              : [...prev, expected.stringNumber]
          );
        }
      };

      cpStreamRef.current = stream;
      cpCtxRef.current = ctx;
      cpWorkletRef.current = worklet;
      setCpMicActive(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) {
        void ctx.close().catch(() => {});
      }
      if (!isStale()) {
        stopCpMic();
        setCpMicError("Microphone access was denied or no input device was found. Allow mic access in browser settings or tap strings to compare by ear.");
      }
    }
  }

  // Scale Runner sequence & Metronome sync
  const srMatrix = useMemo(
    () =>
      buildFretboardMatrix({
        instrument,
        tuningId: activeTuningId,
        root: srRoot,
        scaleId: srScaleId,
        capo: 0,
        fretCount: 15,
      }),
    [instrument, activeTuningId, srRoot, srScaleId]
  );

  const srSequence = useMemo(() => {
    if (srMode === "spider") {
      const seq: Array<{ stringNumber: number; fret: number; frequencyHz: number }> = [];
      for (const str of srMatrix.strings) {
        for (const fret of [1, 2, 3, 4]) {
          const cell = str.cells[fret];
          if (cell) {
            seq.push({
              stringNumber: cell.stringNumber,
              fret: cell.fret,
              frequencyHz: cell.frequencyHz,
            });
          }
        }
      }
      return seq;
    }
    const seq: Array<{ stringNumber: number; fret: number; frequencyHz: number }> = [];
    for (const str of srMatrix.strings) {
      for (const cell of str.cells.slice(0, 6)) {
        if (cell.isInScale) {
          seq.push({
            stringNumber: cell.stringNumber,
            fret: cell.fret,
            frequencyHz: cell.frequencyHz,
          });
        }
      }
    }
    return seq;
  }, [srMode, srMatrix]);

  const srEngineRef = useRef<MetronomeEngine | null>(null);

  useEffect(() => {
    return () => {
      srEngineRef.current?.destroy();
      srEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!srRunning || srSequence.length === 0) {
      srEngineRef.current?.stop();
      return;
    }
    // Pause global Metronome Dock to prevent dual-scheduler audio collision
    stopOtherAudio("practice-page");
    if (!srEngineRef.current) {
      srEngineRef.current = new MetronomeEngine();
    }
    const engine = srEngineRef.current;
    engine.setVisualCallback((ev) => {
      if (ev.subIndex !== 0) return;
      setSrStepIdx((idx) => {
        const next = (idx + 1) % srSequence.length;
        return next;
      });
    });
    void engine.start({
      bpm: srBpm,
      timeSignature: "4/4",
      subdivision: "quarter",
      groove: "click",
      visualOffsetMs: audioLatencyOffsetMs,
    });
    return () => {
      engine.stop();
    };
  }, [srRunning, srBpm, srSequence.length, audioLatencyOffsetMs]);

  const activeScaleCell = srRunning ? srSequence[srStepIdx] ?? null : null;

  function launchRoutineBlock(block: DailyRoutineBlock) {
    setRunnerPaused(true);
    if (block.type === "TUNER_WARMUP") {
      setSrMode("spider");
      setSrBpm(block.config.bpm ?? 60);
      setSrStepIdx(0);
      setTab("scale-runner");
      return;
    }
    if (block.type === "OMC") {
      if (block.config.chords && block.config.chords.length >= 2) {
        setOmcChords(block.config.chords);
      }
      setOmcCount(0);
      omcCountRef.current = 0;
      omcEndTimeMsRef.current = null;
      setOmcSecondsLeft(60);
      setOmcRunning(false);
      setOmcResultMsg(null);
      setTab("omc");
      return;
    }
    if (block.type === "RHYTHM_TECHNIQUE") {
      setSrMode("scale");
      if (block.config.scaleRoot) setSrRoot(block.config.scaleRoot);
      if (block.config.scaleId) setSrScaleId(block.config.scaleId as ScaleId);
      setSrBpm(block.config.bpm ?? 75);
      setSrStepIdx(0);
      setTab("scale-runner");
    }
  }

  return (
    <div
      data-testid="practice-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Daily Practice Engine
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {instrument === "GUITAR" ? "Guitar" : "Ukulele"} · {displayFocusSummary}
          </p>
        </div>

        {!zenMode && (
          <div data-testid="practice-streak-badges" className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 text-xs font-semibold">
              <Flame className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <span>{streak.currentStreakDays}d streak</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 text-xs font-semibold">
              <Shield className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>{streak.streakFreezeAvailable} shield</span>
            </div>
          </div>
        )}
      </div>

      {practiceError && (
        <div
          role="alert"
          data-testid="practice-error-alert"
          className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          {practiceError}
        </div>
      )}

      {/* Ukulele Pre-Session Quick Tune (30s) Nudge (PRD 5.1.1.4) */}
      {instrument === "UKULELE" && !ukeNudgeDismissed && (
        <div
          data-testid="uke-quick-tune-nudge"
          className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <span className="text-amber-900 dark:text-amber-200">
            Nylon ukulele strings stretch quickly—take 30s to check G-C-E-A before drilling.
          </span>
          <div className="flex items-center gap-2">
            <Link
              href="/tuner"
              className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center"
            >
              Quick Tune (30s)
            </Link>
            <button
              type="button"
              onClick={() => setUkeNudgeDismissed(true)}
              className="min-h-[44px] px-3 rounded-xl border border-amber-600/40 dark:border-amber-500/40 text-xs text-amber-900 dark:text-amber-200"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Practice Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Practice Modes">
        {(
          [
            { id: "routine", label: "Daily Routine" },
            { id: "omc", label: "One-Minute Changes" },
            { id: "chord-perfect", label: "Chord Perfect" },
            { id: "scale-runner", label: "Spider & Scale Runner" },
            { id: "rhythm", label: "Rhythm & Silent Bars" },
            { id: "chord-chroma", label: "Open-Chord Mic" },
          ] as { id: PracticeTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold transition-colors ${
              tab === t.id
                ? "border-brand-500 bg-brand-500 text-white"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-900 text-slate-600 dark:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DAILY ROUTINE */}
      {tab === "routine" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Duration:</span>
              {([10, 15, 20, 30] as RoutineDurationMinutes[]).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMinutes(mins)}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ${
                    durationMinutes === mins
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setSessionCompletedMsg(null);
                setBlockIndex(0);
                setBlockRemainingSec(routine.blocks[0]?.durationSeconds ?? 120);
                setRunnerPaused(false);
                setRunnerActive(true);
              }}
              className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Play className="h-4 w-4" />
              <span>Start Today&apos;s Routine</span>
            </button>
          </div>

          {sessionCompletedMsg && (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3.5 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{sessionCompletedMsg}</span>
            </div>
          )}

          {runnerActive ? (
            <div className="rounded-2xl border border-brand-500/40 bg-white dark:bg-surface-900 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                  Block {blockIndex + 1} of {routine.blocks.length}
                </span>
                <div className="flex items-center gap-2 text-2xl font-extrabold tabular-nums">
                  <Timer className="h-5 w-5 text-brand-700 dark:text-brand-400" />
                  <span>
                    {Math.floor(blockRemainingSec / 60)}:
                    {String(blockRemainingSec % 60).padStart(2, "0")}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-bold">
                  {routine.blocks[blockIndex]?.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {routine.blocks[blockIndex]?.description}
                </p>
              </div>

              {(() => {
                const activeBlock = routine.blocks[blockIndex];
                if (!activeBlock) return null;
                return (
                  <div
                    data-testid="routine-block-launchers"
                    className="flex flex-wrap items-center gap-2.5 pt-1"
                  >
                    {activeBlock.type === "TUNER_WARMUP" && (
                      <>
                        <Link
                          href="/tuner"
                          className="min-h-[44px] px-4 rounded-xl bg-brand-500/15 border border-brand-500/40 text-brand-700 dark:text-brand-400 text-xs font-semibold flex items-center"
                        >
                          Open Quick Tuner
                        </Link>
                        <button
                          type="button"
                          onClick={() => launchRoutineBlock(activeBlock)}
                          className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold"
                        >
                          Launch Spider Warmup
                        </button>
                      </>
                    )}
                    {activeBlock.type === "OMC" && (
                      <button
                        type="button"
                        onClick={() => launchRoutineBlock(activeBlock)}
                        className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold"
                      >
                        Launch OMC ({activeBlock.config.chords?.join(" ↔ ") ?? "Chords"})
                      </button>
                    )}
                    {activeBlock.type === "RHYTHM_TECHNIQUE" && (
                      <button
                        type="button"
                        onClick={() => launchRoutineBlock(activeBlock)}
                        className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold"
                      >
                        Open Scale / Rhythm Runner
                      </button>
                    )}
                    {activeBlock.type === "SONG" && (
                      <Link
                        href={
                          activeBlock.config.songId
                            ? `/songs/${activeBlock.config.songId}`
                            : "/songs"
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold flex items-center"
                      >
                        {activeBlock.config.songTitle
                          ? `Open ${activeBlock.config.songTitle}`
                          : "Browse Practice Songs"}
                      </Link>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setRunnerPaused((p) => !p)}
                  className="min-h-[44px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold flex items-center gap-2"
                >
                  {runnerPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  <span>{runnerPaused ? "Resume" : "Pause"}</span>
                </button>

                {blockIndex + 1 < routine.blocks.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      const next = blockIndex + 1;
                      setBlockIndex(next);
                      setBlockRemainingSec(routine.blocks[next].durationSeconds);
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-slate-100 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 text-sm font-semibold"
                  >
                    Next Block
                  </button>
                ) : null}

                <button
                  type="button"
                  disabled={completingSession}
                  onClick={() => void completeRoutineSession()}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 text-sm font-bold"
                >
                  {completingSession ? "Logging..." : "Complete & Log Session"}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {routine.blocks.map((block, idx) => (
                <div
                  key={block.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-brand-700 dark:text-brand-400">
                    <span>Block {idx + 1}</span>
                    <span>{Math.round(block.durationSeconds / 60)} min</span>
                  </div>
                  <h2 className="font-bold text-base">{block.title}</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {block.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* F14: Spaced-Repetition (FSRS) Review Queue */}
          <section
            data-testid="fsrs-review-queue"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">
                  FSRS Spaced-Repetition Review Queue (90% Target Retention)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Average recall retention: <strong>{srsAvgRetention}%</strong> · Cards adapt automatically after drills or manual self-rating.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-400 text-xs font-semibold">
                {srsCards.filter((c) => c.isDue).length} due now
              </span>
            </div>

            {srsCards.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Complete a drill or lesson to populate your FSRS review schedule.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {srsCards.slice(0, 4).map((card) => (
                  <div
                    key={card.id}
                    data-testid={`srs-card-${card.itemKey}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-sm">{card.displayName}</span>
                      <span className="text-slate-600 dark:text-slate-400">
                        {card.isDue
                          ? "Due today"
                          : `Next in ${card.scheduledDays}d`}{" "}
                        · {card.retrievabilityPct}%
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { grade: 1 as const, label: "Again" },
                          { grade: 2 as const, label: "Hard" },
                          { grade: 3 as const, label: "Good" },
                          { grade: 4 as const, label: "Easy" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.grade}
                          type="button"
                          disabled={srsSavingKey === card.itemKey}
                          onClick={() => void submitSrsRating(card, opt.grade)}
                          className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-xs font-semibold"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: ONE-MINUTE CHANGES & PERFECT FAST */}
      {tab === "omc" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {PRESET_PAIRS[instrument].map((pair) => {
                  const key = pair.join("-");
                  const selected = key === targetKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setOmcChords(pair);
                        setOmcCount(0);
                        omcCountRef.current = 0;
                        omcEndTimeMsRef.current = null;
                        omcTimerDoneRef.current = false;
                        setOmcSecondsLeft(60);
                        setOmcActiveChordIdx(0);
                        setOmcRunning(false);
                        setOmcResultMsg(null);
                      }}
                      className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ${
                        selected
                          ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                          : "border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {pair.join(" ↔ ")}
                    </button>
                  );
                })}
              </div>

              <div className="flex rounded-xl bg-slate-200 dark:bg-surface-800 p-1">
                {(
                  [
                    { id: "OMC", label: "60s OMC" },
                    { id: "PERFECT_FAST", label: "Perfect Fast" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setOmcMode(m.id);
                      setOmcRunning(false);
                      omcEndTimeMsRef.current = null;
                      setOmcSecondsLeft(60);
                      setOmcActiveChordIdx(0);
                    }}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold ${
                      omcMode === m.id
                        ? "bg-brand-500 text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {omcMode === "PERFECT_FAST" && (
              <div
                data-testid="perfect-fast-bpm-bar"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-500/30 bg-brand-500/10 px-3.5 py-2.5 text-xs"
              >
                <span className="text-brand-800 dark:text-brand-300 font-medium">
                  Perfect Fast paces chord changes on Beat 1 of every bar at{" "}
                  <strong>{perfectFastBpm} BPM</strong>.
                </span>
                <label htmlFor="practice-perfect-fast-bpm" className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  <span>{perfectFastBpm} BPM</span>
                  <input
                    id="practice-perfect-fast-bpm"
                    name="perfectFastBpm"
                    type="range"
                    aria-label="Perfect Fast BPM"
                    min={40}
                    max={160}
                    step={5}
                    value={perfectFastBpm}
                    onChange={(e) => setPerfectFastBpm(Number(e.target.value))}
                    className="accent-brand-500 min-h-[44px]"
                  />
                </label>
              </div>
            )}

            {/* Custom Chord Selector */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Custom Chords:</span>
              {omcChords.map((c, idx) => (
                <select
                  key={`${idx}-${c}`}
                  id={`practice-omc-chord-${idx}`}
                  name={`practiceOmcChord_${idx}`}
                  aria-label={`Chord ${idx + 1}`}
                  value={c}
                  onChange={(e) => {
                    const next = [...omcChords];
                    next[idx] = e.target.value;
                    setOmcChords(next);
                  }}
                  className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
                >
                  {ALL_SELECTABLE_CHORDS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>

          {/* Side-by-side Chord Diagrams */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {omcChords.map((symbol, idx) => {
              const voicing = getChordVoicings(symbol, instrument, activeTuningId)[0];
              if (!voicing) return null;
              return (
                <div
                  key={`${symbol}-${idx}`}
                  className={`rounded-2xl border p-4 bg-white dark:bg-surface-900 transition-colors ${
                    omcRunning && omcActiveChordIdx === idx
                      ? "border-brand-500 shadow-[0_0_16px_rgba(249,115,22,0.2)]"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="text-center font-bold text-lg mb-2">{symbol}</div>
                  <ChordDiagram voicing={voicing} leftHanded={isLeftHanded} />
                </div>
              );
            })}
          </div>

          {omcChords.length >= 2 && (
            <ChordTransitionCard
              fromChord={omcChords[omcActiveChordIdx % omcChords.length]}
              toChord={omcChords[(omcActiveChordIdx + 1) % omcChords.length]}
              instrument={instrument}
              tuningId={activeTuningId}
              leftHanded={isLeftHanded}
            />
          )}

          {/* Counter & Controls */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Time Remaining
                </div>
                <div
                  data-testid="omc-timer"
                  className="text-4xl font-extrabold tabular-nums"
                >
                  {Math.floor(Math.max(0, Math.floor(omcSecondsLeft)) / 60)}:{String(Math.max(0, Math.floor(omcSecondsLeft)) % 60).padStart(2, "0")}
                </div>
              </div>

              <div className="text-center">
                <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Switches
                </div>
                <div
                  data-testid="omc-score"
                  className="text-4xl font-extrabold text-brand-700 dark:text-brand-400 tabular-nums"
                >
                  {omcCount}
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Personal Best
                </div>
                <div className="text-xl font-bold flex items-center justify-end gap-1.5">
                  <Award className="h-5 w-5 text-amber-400" />
                  <span>{omcBest} / min</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  30+ Bronze · 50+ Silver · 60+ Gold
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                data-testid="omc-start-btn"
                onClick={() => {
                  setOmcResultMsg(null);
                  setOmcCount(0);
                  omcCountRef.current = 0;
                  omcEndTimeMsRef.current = Date.now() + 60_000;
                  omcTimerDoneRef.current = false;
                  setOmcSecondsLeft(60);
                  setOmcActiveChordIdx(0);
                  setOmcRunning(true);
                }}
                className="min-h-[52px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold flex items-center justify-center gap-2"
              >
                <Play className="h-4 w-4" />
                <span>{omcRunning ? "Restart 60s" : "Start 60s Drill"}</span>
              </button>

              <button
                type="button"
                data-testid="omc-count-btn"
                disabled={!omcRunning}
                onClick={incrementOmcCount}
                className="min-h-[56px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-base"
              >
                Count Change (Space)
              </button>

              <button
                type="button"
                data-testid="omc-save-btn"
                disabled={omcSaving || (!omcRunning && omcCount === 0)}
                onClick={() => void saveOmcResult(omcCount)}
                className="min-h-[52px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 disabled:opacity-50 font-semibold text-sm"
              >
                {omcSaving ? "Saving..." : "End & Save Drill"}
              </button>
            </div>

            {omcResultMsg && (
              <div
                data-testid="omc-saved-banner"
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 font-medium"
              >
                {omcResultMsg}
              </div>
            )}

            {omcHistory.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Recent Trend ({omcChords.join(" ↔ ")})
                </div>
                <TrendSparkline records={omcHistory} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CHORD PERFECT */}
      {tab === "chord-perfect" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Buzz &amp; Mute Isolator</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Pluck each highlighted string cleanly one-by-one at 50 BPM.
                </p>
              </div>
              <select
                id="practice-cp-chord"
                name="practiceCpChord"
                aria-label="Chord Perfect Chord"
                value={cpChord}
                onChange={(e) => {
                  setCpChord(e.target.value);
                  setCpStringIdx(0);
                  setCpCleanStrings([]);
                }}
                className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm font-semibold"
              >
                {ALL_SELECTABLE_CHORDS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {cpVoicing && (
              <ChordDiagram voicing={cpVoicing} leftHanded={isLeftHanded} />
            )}

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setCpPlaying((v) => !v)}
                className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center gap-2"
              >
                {cpPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{cpPlaying ? "Pause 50 BPM" : "Auto-Step Strings"}</span>
              </button>

              {!noMicMode && (
                <button
                  type="button"
                  onClick={() => void toggleChordPerfectMic()}
                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold flex items-center gap-2 ${
                    cpMicActive
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  <Mic className="h-4 w-4" />
                  <span>{cpMicActive ? "Mic Listening" : "Verify With Mic"}</span>
                </button>
              )}
            </div>
            {cpMicError && (
              <div
                role="alert"
                data-testid="cp-mic-error"
                className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
              >
                {cpMicError}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-3">
            <h3 className="font-semibold text-sm">String-by-String Check</h3>
            <div className="space-y-2">
              {cpSoundSpecs.map((spec, idx) => {
                const isCurrent = cpStringIdx === idx;
                const isClean = cpCleanStrings.includes(spec.stringNumber);
                return (
                  <button
                    key={spec.stringNumber}
                    type="button"
                    onClick={() => {
                      setCpStringIdx(idx);
                      if (spec.frequencyHz) {
                        void playPluckedFrequency(spec.frequencyHz, { instrument });
                      }
                    }}
                    className={`w-full min-h-[48px] px-4 rounded-xl border flex items-center justify-between text-sm transition-colors ${
                      isClean
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : isCurrent
                          ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-white"
                          : "border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    <span className="font-semibold">
                      String {spec.stringNumber} ·{" "}
                      {spec.fret < 0 ? "Muted (Skip)" : `Fret ${spec.fret} (${spec.noteName})`}
                    </span>
                    <Volume2 className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SPIDER & SCALE RUNNER */}
      {tab === "scale-runner" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["spider", "scale"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setSrMode(m);
                    setSrStepIdx(0);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold capitalize ${
                    srMode === m
                      ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-400"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  {m === "spider" ? "1-2-3-4 Spider Walk" : "Scale Pattern"}
                </button>
              ))}

              {srMode === "scale" && (
                <>
                  <select
                    id="practice-sr-root"
                    name="practiceSrRoot"
                    aria-label="Scale Runner Root"
                    value={srRoot}
                    onChange={(e) => setSrRoot(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
                  >
                    {CHORD_ROOTS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    id="practice-sr-scale"
                    name="practiceSrScale"
                    aria-label="Scale Runner Type"
                    value={srScaleId}
                    onChange={(e) => setSrScaleId(e.target.value as ScaleId)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
                  >
                    {SCALE_DEFINITIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="practice-sr-bpm" className="text-xs font-semibold">
                {srBpm} BPM
                <input
                  id="practice-sr-bpm"
                  name="practiceSrBpm"
                  type="range"
                  min={50}
                  max={160}
                  value={srBpm}
                  onChange={(e) => setSrBpm(Number(e.target.value))}
                  className="ml-2 accent-brand-500 align-middle min-h-[44px]"
                />
              </label>

              <button
                type="button"
                onClick={() => setSrRunning((r) => !r)}
                className={`min-h-[44px] px-4 rounded-xl font-semibold text-sm flex items-center gap-2 ${
                  srRunning
                    ? "bg-red-500 text-white"
                    : "bg-brand-500 text-white"
                }`}
              >
                {srRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{srRunning ? "Stop Runner" : "Start Runner"}</span>
              </button>

              <button
                type="button"
                onClick={() => setSrStepIdx(0)}
                aria-label="Reset runner"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <FullNeckFretboard
            matrix={srMatrix}
            displayMode="notes"
            leftHanded={isLeftHanded}
            highlightedCell={
              activeScaleCell
                ? {
                    stringNumber: activeScaleCell.stringNumber,
                    fret: activeScaleCell.fret,
                  }
                : null
            }
            onFretClick={(cell) =>
              void playPluckedFrequency(cell.frequencyHz, { instrument })
            }
          />
        </div>
      )}

      {/* TAB 5: MUTED-STRING RHYTHM & SILENT BARS */}
      {tab === "rhythm" && <RhythmTrainerClient instrument={instrument} />}

      {/* TAB 6: REAL-TIME 4096-PT OPEN-CHORD CHROMAGRAM DRILL */}
      {tab === "chord-chroma" && (
        <ChordChromagramDrill
          instrument={instrument}
          tuningId={activeTuningId}
        />
      )}
    </div>
  );
}
