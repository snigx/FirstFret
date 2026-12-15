"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Play,
  Search,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import {
  BEGINNER_ESSENTIAL_SYMBOLS,
  CHORD_QUALITIES,
  CHORD_ROOTS,
  getAllChordsForFilter,
  getChordVoicings,
  getVoicingSoundSpecs,
  type ChordSortMode,
  type ChordVoicing,
} from "@/core/chords/catalog";
import {
  TUNING_PRESETS,
  getDefaultTuningId,
  getTuningById,
  type InstrumentKey,
} from "@/core/tunings/presets";
import { playChordFrequencies } from "@/audio/sound-engine";
import { useAppStore } from "@/store/useAppStore";
import { ChordDiagram } from "./ChordDiagram";
import { ChordTransitionCard } from "./ChordTransitionCard";

interface ChordsClientProps {
  initialInstrument: InstrumentKey;
  initialTuningId: string;
  initialKnownChords: Record<InstrumentKey, string[]>;
  hasExplicitInstrumentParam?: boolean;
  isGuest?: boolean;
}

function ChordCard({
  baseChord,
  tuningId,
  isKnown,
  onToggleKnown,
}: {
  baseChord: ChordVoicing;
  tuningId: string;
  isKnown: boolean;
  onToggleKnown: (symbol: string) => void;
}) {
  const voicings = useMemo(
    () => getChordVoicings(baseChord.symbol, baseChord.instrument, tuningId),
    [baseChord.symbol, baseChord.instrument, tuningId]
  );
  const [voicingIdx, setVoicingIdx] = useState(0);

  useEffect(() => {
    setVoicingIdx(0);
  }, [baseChord.symbol, baseChord.instrument, tuningId]);

  const activeVoicing = voicings[voicingIdx] ?? baseChord;
  const soundSpecs = useMemo(
    () => getVoicingSoundSpecs(activeVoicing),
    [activeVoicing]
  );

  function handlePlay(mode: "strum" | "arpeggiate") {
    void playChordFrequencies(
      soundSpecs.map((s) => s.frequencyHz),
      { instrument: activeVoicing.instrument, mode }
    );
  }

  return (
    <div
      data-testid={`chord-card-${activeVoicing.symbol}`}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 flex flex-col justify-between space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{activeVoicing.symbol}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {soundSpecs.map((s) => (s.fret < 0 ? "X" : s.fret)).join(" ")} ·{" "}
            {soundSpecs
              .filter((s) => s.noteName)
              .map((s) => s.noteName)
              .join(" ")}
          </p>
        </div>

        <button
          type="button"
          data-testid={`known-toggle-${activeVoicing.symbol}`}
          onClick={() => onToggleKnown(activeVoicing.symbol)}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
            isKnown
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-500"
          }`}
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{isKnown ? "Known" : "I Know This"}</span>
        </button>
      </div>

      <ChordDiagram voicing={activeVoicing} />

      {/* Voicings Carousel */}
      {voicings.length > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label={`Previous voicing for ${activeVoicing.symbol}`}
            onClick={() =>
              setVoicingIdx((i) => (i - 1 + voicings.length) % voicings.length)
            }
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Voicing {voicingIdx + 1} of {voicings.length}
          </span>
          <button
            type="button"
            aria-label={`Next voicing for ${activeVoicing.symbol}`}
            onClick={() => setVoicingIdx((i) => (i + 1) % voicings.length)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Strum & Arpeggiate */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handlePlay("strum")}
          className="min-h-[44px] px-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Volume2 className="h-4 w-4" />
          <span>Strum</span>
        </button>
        <button
          type="button"
          onClick={() => handlePlay("arpeggiate")}
          className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-surface-800 text-xs font-semibold flex items-center justify-center gap-1.5"
        >
          <Play className="h-4 w-4" />
          <span>Arpeggiate</span>
        </button>
      </div>
    </div>
  );
}

export function ChordsClient({
  initialInstrument,
  initialTuningId,
  initialKnownChords,
  hasExplicitInstrumentParam = false,
  isGuest = false,
}: ChordsClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const handedness = useAppStore((s) => s.handedness);
  const setStoreInstrument = useAppStore((s) => s.setActiveInstrument);

  const [instrument, setInstrument] = useState<InstrumentKey>(() =>
    isGuest && !hasExplicitInstrumentParam ? storeInstrument : initialInstrument
  );
  const [tuningId, setTuningId] = useState<string>(() => {
    const resolved =
      isGuest && !hasExplicitInstrumentParam ? storeInstrument : initialInstrument;
    return resolved === initialInstrument
      ? initialTuningId
      : getDefaultTuningId(resolved);
  });
  const [rootFilter, setRootFilter] = useState<string>("ALL");
  const [qualityFilter, setQualityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | "ESSENTIALS" | "MAJOR" | "MINOR" | "SEVENTH_JAZZ" | "SUS_POWER" | "KNOWN"
  >("ALL");
  const [sortMode, setSortMode] = useState<ChordSortMode>("usage");
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [transitionFrom, setTransitionFrom] = useState<string>(
    initialInstrument === "UKULELE" ? "F" : "G"
  );
  const [transitionTo, setTransitionTo] = useState<string>(
    initialInstrument === "UKULELE" ? "G7" : "D"
  );
  const [knownByInstrument, setKnownByInstrument] = useState(initialKnownChords);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const [chordError, setChordError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!showSignupPrompt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSignupPrompt(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSignupPrompt]);

  useEffect(() => {
    if (!isGuest && storeHydrated && storeInstrument !== instrument) {
      setInstrument(storeInstrument);
      setTuningId(getDefaultTuningId(storeInstrument));
    }
  }, [isGuest, storeHydrated, storeInstrument, instrument]);

  const presets = useMemo(
    () => TUNING_PRESETS.filter((p) => p.instrument === instrument),
    [instrument]
  );

  const activePreset = getTuningById(tuningId) ?? presets[0];

  const knownList = useMemo(
    () => knownByInstrument[instrument] ?? [],
    [knownByInstrument, instrument]
  );

  const chords = useMemo(() => {
    const categoryQualities =
      categoryFilter === "MAJOR"
        ? ["major"]
        : categoryFilter === "MINOR"
          ? ["minor"]
          : categoryFilter === "SEVENTH_JAZZ"
            ? ["7", "maj7", "m7"]
            : categoryFilter === "SUS_POWER"
              ? ["sus2", "sus4", "5"]
              : undefined;

    const base = getAllChordsForFilter({
      instrument,
      tuningId: activePreset.id,
      root: rootFilter,
      quality: qualityFilter,
      qualities: categoryQualities,
      query: searchQuery,
      sortBy: sortMode,
    });

    if (categoryFilter === "ESSENTIALS") {
      const essentials = new Set(BEGINNER_ESSENTIAL_SYMBOLS[instrument]);
      return base.filter((c) => essentials.has(c.symbol));
    }
    if (categoryFilter === "KNOWN") {
      const knownSet = new Set(knownList);
      return base.filter((c) => knownSet.has(c.symbol));
    }
    return base;
  }, [
    instrument,
    activePreset.id,
    rootFilter,
    qualityFilter,
    categoryFilter,
    searchQuery,
    sortMode,
    knownList,
  ]);

  useEffect(() => {
    setVisibleCount(36);
  }, [instrument, categoryFilter, rootFilter, qualityFilter, searchQuery, sortMode]);

  function handleInstrumentChange(next: InstrumentKey) {
    setInstrument(next);
    setTuningId(getDefaultTuningId(next));
    setTransitionFrom(next === "UKULELE" ? "F" : "G");
    setTransitionTo(next === "UKULELE" ? "G7" : "D");
    setStoreInstrument(next);
    if (!isGuest) {
      void fetch("/api/me/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeInstrument: next }),
      }).catch(() => {});
    }
  }

  async function handleToggleKnown(symbol: string) {
    if (isGuest) {
      setShowSignupPrompt(true);
      return;
    }

    setChordError(null);
    const prevList = knownByInstrument[instrument] ?? [];
    const exists = prevList.includes(symbol);
    // Optimistic update
    const nextList = exists
      ? prevList.filter((c) => c !== symbol)
      : [...prevList, symbol];
    setKnownByInstrument((prev) => ({ ...prev, [instrument]: nextList }));

    try {
      const res = exists
        ? await fetch(
            `/api/chords/known/${encodeURIComponent(symbol)}?instrument=${instrument}`,
            { method: "DELETE" }
          )
        : await fetch("/api/chords/known", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chordName: symbol, instrument }),
          });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { knownChords: string[] };
      setKnownByInstrument((prev) => ({
        ...prev,
        [instrument]: data.knownChords,
      }));
    } catch {
      // Revert on failure
      setKnownByInstrument((prev) => ({ ...prev, [instrument]: prevList }));
      setChordError(`Could not update known status for ${symbol}. Please try again.`);
    }
  }

  return (
    <div
      data-testid="chords-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {instrument === "GUITAR" ? "Guitar" : "Ukulele"} Chord Library
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {activePreset.name} · {knownList.length} known chords
            {handedness === "LEFT" ? " · Left-Handed Mirrored" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGuest && (
            <div
              role="group"
              aria-label="Chord Library Instrument"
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
          )}

          <Link
            href={`/fretboard?instrument=${instrument.toLowerCase()}&tuning=${encodeURIComponent(
              activePreset.id
            )}`}
            data-testid="chords-to-fretboard-link"
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-sm font-semibold flex items-center gap-2"
          >
            <Compass className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <span>Scale Fretboard</span>
          </Link>
        </div>
      </div>

      {/* One-Tap Chord Family Category Pills */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Chord Categories"
      >
        {(
          [
            { id: "ALL", label: "All (Most Used)" },
            { id: "ESSENTIALS", label: "Essentials" },
            { id: "MAJOR", label: "Major" },
            { id: "MINOR", label: "Minor" },
            { id: "SEVENTH_JAZZ", label: "7th & Jazz" },
            { id: "SUS_POWER", label: "Sus & Power" },
            ...(!isGuest ? [{ id: "KNOWN" as const, label: `My Known (${knownList.length})` }] : []),
          ] as const
        ).map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={categoryFilter === cat.id}
            onClick={() => {
              setCategoryFilter(cat.id);
              setQualityFilter("ALL");
            }}
            className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
              categoryFilter === cat.id
                ? "border-brand-500 bg-brand-500 text-white"
                : "border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-900 text-slate-600 dark:text-slate-300"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="chord-search"
              name="chordSearch"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chord (e.g. Am, Fmaj7)..."
              aria-label="Search chords"
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>

          <select
            id="chord-tuning"
            name="chordTuning"
            aria-label="Chord Tuning"
            value={activePreset.id}
            onChange={(e) => setTuningId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            id="chord-root-filter"
            name="chordRootFilter"
            aria-label="Root Note"
            value={rootFilter}
            onChange={(e) => setRootFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
          >
            <option value="ALL">All Root Notes</option>
            {CHORD_ROOTS.map((r) => (
              <option key={r} value={r}>
                Root: {r}
              </option>
            ))}
          </select>

          <select
            id="chord-quality-filter"
            name="chordQualityFilter"
            aria-label="Chord Quality"
            value={qualityFilter}
            onChange={(e) => setQualityFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
          >
            <option value="ALL">All Qualities</option>
            {CHORD_QUALITIES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>

          <select
            id="chord-sort-mode"
            name="chordSortMode"
            aria-label="Sort Chords"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as ChordSortMode)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
          >
            <option value="usage">Sort: Most Used</option>
            <option value="major-first">Sort: Major First</option>
            <option value="alpha">Sort: A–Z by Root</option>
          </select>
        </div>
      </div>

      {/* Anchor-Finger Chord Transition Visualizer (F9) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Chord Transition &amp; Anchor-Finger Check
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="chord-transition-from"
              name="chordTransitionFrom"
              aria-label="Transition From Chord"
              value={transitionFrom}
              onChange={(e) => setTransitionFrom(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
            >
              {["C", "Am", "F", "G", "G7", "D", "Dm", "E", "Em", "A", "Bb", "Bm"].map(
                (sym) => (
                  <option key={`from-${sym}`} value={sym}>
                    From: {sym}
                  </option>
                )
              )}
            </select>
            <select
              id="chord-transition-to"
              name="chordTransitionTo"
              aria-label="Transition To Chord"
              value={transitionTo}
              onChange={(e) => setTransitionTo(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-xs font-semibold"
            >
              {["C", "Am", "F", "G", "G7", "D", "Dm", "E", "Em", "A", "Bb", "Bm"].map(
                (sym) => (
                  <option key={`to-${sym}`} value={sym}>
                    To: {sym}
                  </option>
                )
              )}
            </select>
          </div>
        </div>
        <ChordTransitionCard
          fromChord={transitionFrom}
          toChord={transitionTo}
          instrument={instrument}
          tuningId={activePreset.id}
          leftHanded={handedness === "LEFT"}
          showMiniDiagrams
        />
      </section>

      {/* Chord Cards Grid */}
      {(() => {
        const visibleChords = chords.slice(0, visibleCount);
        const showGroupedSections =
          categoryFilter === "ALL" &&
          sortMode === "usage" &&
          rootFilter === "ALL" &&
          qualityFilter === "ALL" &&
          !searchQuery.trim();
        const essentialsSet = new Set(BEGINNER_ESSENTIAL_SYMBOLS[instrument]);
        const essentialCards = showGroupedSections
          ? visibleChords.filter((c) => essentialsSet.has(c.symbol))
          : [];
        const remainingCards = showGroupedSections
          ? visibleChords.filter((c) => !essentialsSet.has(c.symbol))
          : visibleChords;

        return (
          <div className="space-y-6">
            {essentialCards.length > 0 && (
              <section className="space-y-3" data-testid="chord-essentials-section">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-400 text-xs font-bold uppercase tracking-wider">
                    Beginner Essentials
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    Start with these {essentialCards.length} most-played song chords
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {essentialCards.map((chord) => (
                    <ChordCard
                      key={`${chord.instrument}-${chord.symbol}`}
                      baseChord={chord}
                      tuningId={activePreset.id}
                      isKnown={knownList.includes(chord.symbol)}
                      onToggleKnown={handleToggleKnown}
                    />
                  ))}
                </div>
              </section>
            )}

            {remainingCards.length > 0 && (
              <section className="space-y-3" data-testid="chord-library-section">
                {essentialCards.length > 0 && (
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    More Chords ({chords.length - essentialCards.length})
                  </h2>
                )}
                {chordError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                  >
                    {chordError}
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {remainingCards.map((chord) => (
                    <ChordCard
                      key={`${chord.instrument}-${chord.symbol}`}
                      baseChord={chord}
                      tuningId={activePreset.id}
                      isKnown={knownList.includes(chord.symbol)}
                      onToggleKnown={handleToggleKnown}
                    />
                  ))}
                </div>
              </section>
            )}

            {visibleCount < chords.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  data-testid="load-more-chords-btn"
                  onClick={() => setVisibleCount((c) => c + 36)}
                  className="min-h-[44px] px-6 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-sm font-semibold"
                >
                  Show More Chords (showing {visibleChords.length} of {chords.length})
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Guest Modal for Saving Progress */}
      {showSignupPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create free account"
          onClick={() => setShowSignupPrompt(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-brand-700 dark:text-brand-400 font-semibold">
                <Sparkles className="h-5 w-5" />
                <span>Save Your Progress</span>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowSignupPrompt(false)}
                className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-surface-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Create a free account to save your progress — 100% free forever.
            </p>
            <div className="flex gap-2.5">
              <Link
                href="/signup"
                className="flex-1 min-h-[44px] rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center justify-center"
              >
                Sign Up Free
              </Link>
              <Link
                href="/login"
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium flex items-center justify-center"
              >
                Log In
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
