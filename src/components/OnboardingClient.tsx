"use client";

import React, { useMemo, useState } from "react";
import { GraduationCap, Guitar, Hand, Sparkles, Volume2 } from "lucide-react";
import {
  evaluateDiagnosticScore,
  getDiagnosticQuestions,
} from "@/core/curriculum/diagnostic";
import { getChordVoicings, getVoicingSoundSpecs } from "@/core/chords/catalog";
import { getDefaultTuningId } from "@/core/tunings/presets";
import { playChordFrequencies } from "@/audio/sound-engine";

type Instrument = "GUITAR" | "UKULELE";
type UkeType = "HIGH_G" | "LOW_G" | "BARITONE";
type GuitarStyle = "acoustic" | "electric";
type Handedness = "RIGHT" | "LEFT";
type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export function OnboardingClient() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [instrument, setInstrument] = useState<Instrument>("GUITAR");
  const [guitarStyle, setGuitarStyle] = useState<GuitarStyle>("acoustic");
  const [ukuleleType, setUkuleleType] = useState<UkeType>("HIGH_G");
  const [handedness, setHandedness] = useState<Handedness>("RIGHT");
  const [level, setLevel] = useState<Level>("BEGINNER");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<ReturnType<
    typeof evaluateDiagnosticScore
  > | null>(null);

  const diagnosticQuestions = useMemo(
    () => getDiagnosticQuestions(instrument),
    [instrument]
  );

  async function handleComplete() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const profileRes = await fetch(
        `/api/me/profile/${instrument.toLowerCase()}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            level,
            ...(instrument === "UKULELE" ? { ukuleleType } : { guitarStyle }),
          }),
        }
      );
      if (!profileRes.ok) {
        const err = (await profileRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Could not save instrument profile.");
      }

      const settingsRes = await fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activeInstrument: instrument,
          handedness,
          onboardingCompleted: true,
        }),
      });
      if (!settingsRes.ok) {
        const err = (await settingsRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "Could not save user settings.");
      }

      window.location.assign("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-950 text-slate-100 px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl border border-slate-800 bg-surface-900 p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-400">
            Step {step} of 3
          </span>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-1.5 w-8 rounded-full ${n <= step ? "bg-brand-500" : "bg-slate-700"
                  }`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Guitar className="h-6 w-6 text-brand-400" />
                Choose your primary instrument
              </h1>
              <p className="text-sm text-slate-400">
                You can switch between Guitar and Ukulele anytime—each tracks its own progress.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["GUITAR", "UKULELE"] as Instrument[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setInstrument(opt)}
                  className={`min-h-[88px] p-4 rounded-xl border text-left transition-colors ${instrument === opt
                    ? "border-brand-500 bg-brand-500/10"
                    : "border-slate-700 bg-surface-800 hover:border-slate-600"
                    }`}
                >
                  <div className="font-semibold text-base">
                    {opt === "GUITAR" ? "Guitar (6-String)" : "Ukulele (4-String)"}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {opt === "GUITAR"
                      ? "Acoustic or Electric — Standard, Drop D, E♭ & DADGAD"
                      : "High-G Re-entrant, Low-G, or Baritone (DGBE)"}
                  </div>
                </button>
              ))}
            </div>

            {instrument === "GUITAR" ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-300">Guitar style</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["acoustic", "electric"] as GuitarStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setGuitarStyle(style)}
                      className={`min-h-[44px] rounded-xl border text-sm font-medium capitalize ${guitarStyle === style
                        ? "border-brand-500 bg-brand-500/15 text-brand-300"
                        : "border-slate-700 bg-surface-800 text-slate-300"
                        }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-300">Ukulele tuning type</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: "HIGH_G" as UkeType, label: "High-G (Standard)", sub: "G4-C4-E4-A4" },
                    { id: "LOW_G" as UkeType, label: "Low-G (Linear)", sub: "G3-C4-E4-A4" },
                    { id: "BARITONE" as UkeType, label: "Baritone", sub: "D3-G3-B3-E4" },
                  ].map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setUkuleleType(u.id)}
                      className={`min-h-[56px] p-2.5 rounded-xl border text-left ${ukuleleType === u.id
                        ? "border-brand-500 bg-brand-500/15"
                        : "border-slate-700 bg-surface-800"
                        }`}
                    >
                      <div className="text-sm font-medium">{u.label}</div>
                      <div className="text-xs text-slate-400">{u.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[48px] rounded-xl bg-brand-500 hover:bg-brand-600 font-semibold text-white"
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Hand className="h-6 w-6 text-brand-400" />
                Which hand do you strum with?
              </h1>
              <p className="text-sm text-slate-400">
                Left-handed mode automatically mirrors every chord diagram and fretboard across the app.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: "RIGHT" as Handedness, title: "Right-Handed", desc: "Fret with left hand, strum with right hand" },
                { id: "LEFT" as Handedness, title: "Left-Handed", desc: "Fret with right hand, strum with left hand (mirrored diagrams)" },
              ].map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHandedness(h.id)}
                  className={`min-h-[88px] p-4 rounded-xl border text-left ${handedness === h.id
                    ? "border-brand-500 bg-brand-500/10"
                    : "border-slate-700 bg-surface-800"
                    }`}
                >
                  <div className="font-semibold">{h.title}</div>
                  <div className="text-xs text-slate-400 mt-1">{h.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[48px] px-5 rounded-xl border border-slate-700 text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-1 min-h-[48px] rounded-xl bg-brand-500 hover:bg-brand-600 font-semibold text-white"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <GraduationCap className="h-6 w-6 text-brand-400" />
                Pick your starting level
              </h1>
              <p className="text-sm text-slate-400">
                All three tiers stay completely unlocked—this sets your default daily routine.
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  id: "BEGINNER" as Level,
                  title: "Beginner",
                  desc: "First chords, clean fretting, One-Minute Changes, and your first songs.",
                },
                {
                  id: "INTERMEDIATE" as Level,
                  title: "Intermediate",
                  desc: "Barre chords (F / B♭), CAGED/movable shapes, chucking/syncopation, and blues.",
                },
                {
                  id: "ADVANCED" as Level,
                  title: "Advanced",
                  desc: "Extended jazz voicings, modes, Campanella/chord-melody, and ear transcription.",
                },
              ].map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setLevel(tier.id)}
                  className={`w-full min-h-[72px] p-4 rounded-xl border text-left ${level === tier.id
                    ? "border-brand-500 bg-brand-500/10"
                    : "border-slate-700 bg-surface-800"
                    }`}
                >
                  <div className="font-semibold">{tier.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{tier.desc}</div>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-slate-700 bg-surface-800/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-brand-400" />
                  Not sure where to start?
                </span>
                <button
                  type="button"
                  data-testid="toggle-diagnostic-quiz"
                  onClick={() => setShowQuiz((v) => !v)}
                  className="min-h-[44px] px-3.5 rounded-lg border border-brand-500/50 text-brand-400 text-xs font-semibold"
                >
                  {showQuiz ? "Hide Skill Check" : "Take 2-Minute Skill Check"}
                </button>
              </div>

              {showQuiz && (
                <div className="space-y-4 pt-2 border-t border-slate-700">
                  {diagnosticQuestions.map((q, qIdx) => (
                    <div key={q.id} className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-200">
                          {qIdx + 1}. {q.prompt}
                        </p>
                        {q.audioDemo && (
                          <button
                            type="button"
                            onClick={() => {
                              const tId = getDefaultTuningId(instrument, ukuleleType);
                              const v = getChordVoicings(q.audioDemo!.symbol, instrument, tId)[0];
                              if (v) {
                                const specs = getVoicingSoundSpecs(v);
                                void playChordFrequencies(
                                  specs.map((s) => s.frequencyHz),
                                  { instrument, mode: "strum" }
                                );
                              }
                            }}
                            className="min-h-[44px] px-3 rounded-lg bg-brand-500/20 text-brand-300 text-xs font-semibold flex items-center gap-1 shrink-0"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Hear Reference</span>
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {q.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                            }
                            className={`w-full min-h-[44px] px-3 py-2 rounded-lg border text-left text-xs ${quizAnswers[q.id] === opt.id
                              ? "border-brand-500 bg-brand-500/15 text-brand-200"
                              : "border-slate-700 bg-surface-900 text-slate-300"
                              }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    data-testid="evaluate-diagnostic-btn"
                    onClick={() => {
                      const result = evaluateDiagnosticScore(
                        quizAnswers,
                        diagnosticQuestions
                      );
                      setQuizResult(result);
                      setLevel(result.recommendedLevel);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                  >
                    Recommend My Level
                  </button>

                  {quizResult && (
                    <div
                      data-testid="diagnostic-recommendation"
                      className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200 space-y-1"
                    >
                      <div className="font-bold">
                        Recommended: {quizResult.recommendedLevel} (
                        {quizResult.totalPoints}/{quizResult.maxPoints} pts)
                      </div>
                      <p>{quizResult.rationale}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[48px] px-5 rounded-xl border border-slate-700 text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleComplete}
                className="flex-1 min-h-[48px] rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-60 font-semibold text-white"
              >
                {saving ? "Setting up your dashboard..." : "Finish Setup"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
