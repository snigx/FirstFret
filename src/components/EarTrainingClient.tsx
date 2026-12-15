"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Ear, Play, RotateCcw, Volume2, XCircle } from "lucide-react";
import { getChordVoicings, getVoicingSoundSpecs } from "@/core/chords/catalog";
import {
  CHORD_QUALITY_CHOICES,
  generateChordQualityChallenge,
  generateIntervalChallenge,
  generateTuneByEarChallenge,
  getAvailableIntervalsForLevel,
  type ChordQualityChallenge,
  type EarDrillType,
  type IntervalChallenge,
  type TuneByEarChallenge,
} from "@/core/ear-training/drills";
import {
  getDefaultTuningId,
  getTuningById,
  type DifficultyLevel,
  type InstrumentKey,
} from "@/core/tunings/presets";
import {
  playChordFrequencies,
  playPluckedFrequency,
} from "@/audio/sound-engine";
import { useAppStore } from "@/store/useAppStore";

interface EarScoreHistoryItem {
  id: string;
  instrument?: InstrumentKey;
  drillType: string;
  correct: number;
  total: number;
  recordedAt: string;
}

interface EarTrainingClientProps {
  initialInstrument: InstrumentKey;
  initialLevel: DifficultyLevel;
  initialTuningId: string;
  initialTuningsByInstrument?: Partial<Record<InstrumentKey, string>>;
  initialLevelsByInstrument?: Partial<Record<InstrumentKey, DifficultyLevel>>;
  initialScores: EarScoreHistoryItem[];
}

const ROUND_SIZE = 5;

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function EarTrainingClient({
  initialInstrument,
  initialLevel,
  initialTuningId,
  initialTuningsByInstrument,
  initialLevelsByInstrument,
  initialScores,
}: EarTrainingClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const instrument = storeHydrated ? storeInstrument : initialInstrument;

  const [hydrated, setHydrated] = useState(false);
  const [drillType, setDrillType] = useState<EarDrillType>("CHORD_QUALITY");
  const [questionNum, setQuestionNum] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [roundFinished, setRoundFinished] = useState(false);
  const [scores, setScores] = useState<EarScoreHistoryItem[]>(initialScores);
  const [scoreError, setScoreError] = useState<string | null>(null);

  const activeLevel =
    initialLevelsByInstrument?.[instrument] ?? initialLevel;

  const activePreset = useMemo(() => {
    const preferredId =
      initialTuningsByInstrument?.[instrument] ??
      (instrument === initialInstrument
        ? initialTuningId
        : getDefaultTuningId(instrument));
    const candidate = getTuningById(preferredId);
    if (candidate && candidate.instrument === instrument) {
      return candidate;
    }
    return getTuningById(getDefaultTuningId(instrument))!;
  }, [instrument, initialInstrument, initialTuningId, initialTuningsByInstrument]);

  const [chordQ, setChordQ] = useState<ChordQualityChallenge>(() =>
    generateChordQualityChallenge()
  );
  const [intervalQ, setIntervalQ] = useState<IntervalChallenge>(() =>
    generateIntervalChallenge(initialLevel, initialInstrument)
  );
  const [tuneQ, setTuneQ] = useState<TuneByEarChallenge>(() => {
    const preset = getTuningById(initialTuningId)!;
    return generateTuneByEarChallenge(preset.strings);
  });

  useEffect(() => {
    setHydrated(true);
  }, []);

  const prevInstrumentRef = useRef<InstrumentKey>(instrument);
  useEffect(() => {
    if (prevInstrumentRef.current !== instrument) {
      prevInstrumentRef.current = instrument;
      setQuestionNum(1);
      setCorrectCount(0);
      setSelectedAnswer(null);
      setRoundFinished(false);
      setScoreError(null);
      setChordQ(generateChordQualityChallenge());
      setIntervalQ(generateIntervalChallenge(activeLevel, instrument));
      setTuneQ(generateTuneByEarChallenge(activePreset.strings));
    }
  }, [instrument, activeLevel, activePreset]);

  const intervalChoices = useMemo(
    () => getAvailableIntervalsForLevel(activeLevel),
    [activeLevel]
  );

  const instrumentScores = useMemo(
    () =>
      scores.filter(
        (s) => !s.instrument || s.instrument === instrument
      ),
    [scores, instrument]
  );

  function loadNextQuestion(nextType: EarDrillType = drillType) {
    setSelectedAnswer(null);
    if (nextType === "CHORD_QUALITY") {
      setChordQ(generateChordQualityChallenge());
    } else if (nextType === "INTERVAL") {
      setIntervalQ(generateIntervalChallenge(activeLevel, instrument));
    } else {
      setTuneQ(generateTuneByEarChallenge(activePreset.strings));
    }
  }

  function startNewRound(nextType: EarDrillType = drillType) {
    setDrillType(nextType);
    setQuestionNum(1);
    setCorrectCount(0);
    setRoundFinished(false);
    loadNextQuestion(nextType);
  }

  async function playCurrentPrompt() {
    if (drillType === "CHORD_QUALITY") {
      const voicing = getChordVoicings(
        chordQ.symbol,
        instrument,
        activePreset.id
      )[0];
      if (voicing) {
        const specs = getVoicingSoundSpecs(voicing);
        await playChordFrequencies(
          specs.map((s) => s.frequencyHz),
          { instrument, mode: "strum" }
        );
      }
      return;
    }

    if (drillType === "INTERVAL") {
      const f1 = midiToHz(intervalQ.baseMidi);
      const f2 = midiToHz(intervalQ.baseMidi + intervalQ.semitones);
      await playPluckedFrequency(f1, { instrument, durationSec: 1.2 });
      await playPluckedFrequency(f2, {
        instrument,
        durationSec: 1.2,
        delaySec: intervalQ.harmonic ? 0.02 : 0.65,
      });
      return;
    }

    await playPluckedFrequency(tuneQ.referenceHz, {
      instrument,
      durationSec: 1.0,
    });
    await playPluckedFrequency(tuneQ.detunedHz, {
      instrument,
      durationSec: 1.1,
      delaySec: 0.9,
    });
  }

  async function handleAnswer(choice: string) {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(choice);
    setScoreError(null);

    const expected =
      drillType === "CHORD_QUALITY"
        ? chordQ.answerLabel
        : drillType === "INTERVAL"
          ? intervalQ.answerLabel
          : tuneQ.answer;

    const isCorrect = choice === expected;
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    if (isCorrect) setCorrectCount(nextCorrect);

    if (questionNum >= ROUND_SIZE) {
      setRoundFinished(true);
      try {
        const res = await fetch("/api/ear-training/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instrument,
            drillType,
            correct: nextCorrect,
            total: ROUND_SIZE,
          }),
        });
        if (res.ok) {
          const data = (await res.json().catch(() => null)) as {
            record?: EarScoreHistoryItem;
          } | null;
          if (data?.record) {
            setScores((prev) => [data.record!, ...prev]);
          }
        } else {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          setScoreError(err?.error ?? "Unable to save ear-training score.");
        }
      } catch {
        setScoreError("Network error while saving ear-training score.");
      }
    }
  }

  const expectedAnswer =
    drillType === "CHORD_QUALITY"
      ? chordQ.answerLabel
      : drillType === "INTERVAL"
        ? intervalQ.answerLabel
        : tuneQ.answer;

  const choices: string[] =
    drillType === "CHORD_QUALITY"
      ? CHORD_QUALITY_CHOICES.map((c) => c.label)
      : drillType === "INTERVAL"
        ? intervalChoices.map((i) => i.label)
        : ["Higher (Sharp)", "Lower (Flat)"];

  return (
    <div
      data-testid="ear-training-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-6 max-w-4xl"
    >
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <Ear className="h-7 w-7 text-brand-700 dark:text-brand-400" />
          <span>Ear Training Micro-Drills</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Train chord quality, interval recognition, and pitch intuition on your{" "}
          {instrument === "GUITAR" ? "Guitar" : "Ukulele"}.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist">
        {(
          [
            { id: "CHORD_QUALITY", label: "Chord Quality Quiz" },
            { id: "INTERVAL", label: "Interval Recognition" },
            { id: "TUNE_BY_EAR", label: "Tune-By-Ear Challenge" },
          ] as { id: EarDrillType; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={drillType === t.id}
            onClick={() => startNewRound(t.id)}
            className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold ${
              drillType === t.id
                ? "border-brand-500 bg-brand-500 text-white"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Quiz Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 space-y-5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
          <span>
            Question {questionNum} of {ROUND_SIZE}
          </span>
          <span className="text-emerald-700 dark:text-emerald-400">
            Score: {correctCount}/{ROUND_SIZE}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-base font-semibold">
            {drillType === "CHORD_QUALITY"
              ? "Listen to the chord and identify its quality:"
              : drillType === "INTERVAL"
                ? `Identify the ${intervalQ.harmonic ? "harmonic" : "melodic"} interval:`
                : `Reference string ${tuneQ.stringNote} plays first, then a test tone. Is the second tone higher or lower?`}
          </p>

          <button
            type="button"
            data-testid="ear-play-prompt"
            onClick={() => void playCurrentPrompt()}
            className="min-h-[48px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            <span>Play Sound</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {choices.map((choice) => {
            const isChosen = selectedAnswer === choice;
            const isCorrectChoice = choice === expectedAnswer;
            let cls =
              "border-slate-300 dark:border-slate-700 hover:border-brand-500";
            if (selectedAnswer !== null) {
              if (isCorrectChoice) {
                cls = "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300";
              } else if (isChosen) {
                cls = "border-red-500 bg-red-500/15 text-red-700 dark:text-red-300";
              }
            }

            return (
              <button
                key={choice}
                type="button"
                disabled={selectedAnswer !== null}
                onClick={() => void handleAnswer(choice)}
                className={`min-h-[48px] px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${cls}`}
              >
                {selectedAnswer !== null && isCorrectChoice && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                {selectedAnswer !== null && isChosen && !isCorrectChoice && (
                  <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                )}
                <span>{choice}</span>
              </button>
            );
          })}
        </div>

        {selectedAnswer !== null && !roundFinished && (
          <button
            type="button"
            onClick={() => {
              setQuestionNum((q) => q + 1);
              loadNextQuestion();
            }}
            className="min-h-[44px] px-5 rounded-xl bg-slate-100 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 text-sm font-semibold flex items-center gap-2"
          >
            <Play className="h-4 w-4" />
            <span>Next Question</span>
          </button>
        )}

        {scoreError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            {scoreError}
          </div>
        )}

        {roundFinished && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              Round complete! You scored {correctCount} / {ROUND_SIZE} (
              {Math.round((correctCount / ROUND_SIZE) * 100)}%).
            </div>
            <button
              type="button"
              onClick={() => startNewRound()}
              className="min-h-[44px] px-4 rounded-xl bg-brand-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Play Another Round</span>
            </button>
          </div>
        )}
      </div>

      {/* Recent Scores */}
      {instrumentScores.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-3">
          <h2 className="text-base font-bold">Recent Ear Training Scores</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {instrumentScores.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-800/60 p-3 flex items-center justify-between text-xs"
              >
                <span className="font-semibold">
                  {s.drillType.replace(/_/g, " ")}
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  {s.correct}/{s.total} (
                  {Math.round((s.correct / s.total) * 100)}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
