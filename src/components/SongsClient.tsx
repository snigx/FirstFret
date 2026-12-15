"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Filter,
  Lock,
  Music,
  Plus,
  Search,
  X,
} from "lucide-react";
import { filterPlayableSongs, type PlayableSongCandidate } from "@/core/chordpro";
import type { DifficultyLevel, InstrumentKey } from "@/core/tunings/presets";
import { useAppStore } from "@/store/useAppStore";

export interface SongLibraryItem extends PlayableSongCandidate {
  isPublic: boolean;
}

interface SongsClientProps {
  initialInstrument: InstrumentKey;
  songsByInstrument: Record<InstrumentKey, SongLibraryItem[]>;
  knownChordsByInstrument: Record<InstrumentKey, string[]>;
  initialPlayableOnly?: boolean;
}

const LEVELS: Array<"ALL" | DifficultyLevel> = [
  "ALL",
  "BEGINNER",
  "INTERMEDIATE",
  "ADVANCED",
];

const UKE_TYPES: Array<{ id: "ALL" | "HIGH_G" | "LOW_G" | "BARITONE"; label: string }> = [
  { id: "ALL", label: "All Uke Tunings" },
  { id: "HIGH_G", label: "High-G" },
  { id: "LOW_G", label: "Low-G" },
  { id: "BARITONE", label: "Baritone" },
];

export function SongsClient({
  initialInstrument,
  songsByInstrument,
  knownChordsByInstrument,
  initialPlayableOnly = false,
}: SongsClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const instrument = storeHydrated ? storeInstrument : initialInstrument;

  const [songsState, setSongsState] = useState(songsByInstrument);
  const [levelFilter, setLevelFilter] = useState<"ALL" | DifficultyLevel>("ALL");
  const [ukeTypeFilter, setUkeTypeFilter] = useState<
    "ALL" | "HIGH_G" | "LOW_G" | "BARITONE"
  >("ALL");
  const [playableOnly, setPlayableOnly] = useState(initialPlayableOnly);
  const [allowEasyChords, setAllowEasyChords] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [hydrated, setHydrated] = useState(false);

  React.useEffect(() => {
    setHydrated(true);
  }, []);

  // Custom ChordPro modal state
  const [importOpen, setImportOpen] = useState(false);
  const [customContent, setCustomContent] = useState(
    `{title: My Practice Jam}\n{artist: Custom Arrangement}\n{bpm: 90}\n{strumming: D-DU-UDU}\n{section: Verse}\n[C]First chord rings out [Am]nice and clear,\n[F]Steady rhythm [G7]year by year.`
  );
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const knownChords = useMemo(
    () => knownChordsByInstrument[instrument] ?? [],
    [knownChordsByInstrument, instrument]
  );

  const filteredResult = useMemo(() => {
    const raw = (songsState[instrument] ?? []).filter((song) => {
      if (levelFilter !== "ALL" && song.level !== levelFilter) return false;
      if (
        instrument === "UKULELE" &&
        ukeTypeFilter !== "ALL" &&
        song.ukuleleType !== ukeTypeFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${song.title} ${song.artist} ${song.requiredChords.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filterPlayableSongs(raw, knownChords, {
      instrument,
      simplificationMode: allowEasyChords ? "easy" : "full",
    });
  }, [
    songsState,
    instrument,
    levelFilter,
    ukeTypeFilter,
    searchQuery,
    knownChords,
    allowEasyChords,
  ]);

  const visibleItems = playableOnly
    ? filteredResult.playable
    : filteredResult.allAnnotated;

  useEffect(() => {
    if (!importOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setImportOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [importOpen]);

  async function handleCustomImport(e: React.FormEvent) {
    e.preventDefault();
    if (importing) return;
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch("/api/songs/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          chordProContent: customContent,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        song?: SongLibraryItem;
      } | null;
      if (!res.ok || !data?.song) {
        setImportError(data?.error || "Could not import song.");
        return;
      }
      setSongsState((prev) => ({
        ...prev,
        [instrument]: [data.song!, ...prev[instrument]],
      }));
      setImportOpen(false);
    } catch {
      setImportError("Network error while importing song.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div
      data-testid="songs-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {instrument === "GUITAR" ? "Guitar" : "Ukulele"} Practice Songs
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {filteredResult.playable.length} playable with your {knownChords.length} known chords ·{" "}
            {filteredResult.oneAway.length} only 1 chord away
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start">
          <Link
            href="/songs/local-looper"
            data-testid="open-local-looper-link"
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-brand-500 text-sm font-semibold flex items-center gap-2"
          >
            <Music className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <span>Local MP3 Slow-Downer</span>
          </Link>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>Import Custom ChordPro</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="songs-search-input"
              name="search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, artist, or chord..."
              aria-label="Search songs"
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>

          <select
            id="songs-level-select"
            name="level"
            aria-label="Song Difficulty Level"
            value={levelFilter}
            onChange={(e) =>
              setLevelFilter(e.target.value as "ALL" | DifficultyLevel)
            }
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l === "ALL" ? "All Difficulty Tiers" : l}
              </option>
            ))}
          </select>

          {instrument === "UKULELE" && (
            <select
              id="songs-ukulele-type-select"
              name="ukuleleType"
              aria-label="Ukulele Tuning Tag"
              value={ukeTypeFilter}
              onChange={(e) =>
                setUkeTypeFilter(
                  e.target.value as "ALL" | "HIGH_G" | "LOW_G" | "BARITONE"
                )
              }
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
            >
              {UKE_TYPES.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            data-testid="playable-filter-toggle"
            aria-pressed={playableOnly}
            onClick={() => setPlayableOnly((v) => !v)}
            className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${playableOnly
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              : "border-slate-300 dark:border-slate-700"
              }`}
          >
            <Filter className="h-4 w-4" />
            <span>Playable With My Known Chords</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            data-testid="easy-mode-filter-toggle"
            aria-pressed={allowEasyChords}
            onClick={() => setAllowEasyChords((v) => !v)}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${allowEasyChords
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
              : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400"
              }`}
          >
            {allowEasyChords
              ? "Easy Chord Substitutions Included (e.g. F → Fmaj7)"
              : "Include Easy-Mode Playable Songs"}
          </button>
        </div>
      </div>

      {/* Main Song Cards */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 text-center space-y-2">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No exact matches yet with your current filter. Mark more chords as known in{" "}
            <Link href="/chords" className="text-brand-700 dark:text-brand-400 hover:underline">
              Chord Library
            </Link>{" "}
            or complete Day-1 lessons!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleItems.map(({ song, playability, missingChords }) => (
            <Link
              key={song.id}
              href={`/songs/${song.id}`}
              data-testid={`song-card-${song.slug}`}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 hover:border-brand-500/60 p-5 flex flex-col justify-between space-y-4 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-400 font-semibold capitalize">
                    {song.level.toLowerCase()}
                    {song.ukuleleType ? ` · ${song.ukuleleType.replace("_", "-")}` : ""}
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {song.bpm} BPM · {song.timeSignature}
                  </span>
                </div>

                <h2 className="font-bold text-base group-hover:text-brand-700 dark:group-hover:text-brand-400 transition-colors">
                  {song.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{song.artist}</p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {song.requiredChords.map((c) => (
                    <span
                      key={c}
                      className={`px-2 py-0.5 rounded text-xs font-mono ${missingChords.includes(c)
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                        : "bg-slate-200 dark:bg-surface-800"
                        }`}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                {playability === "playable" ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Playable Now
                  </span>
                ) : playability === "one_away" ? (
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                    <Music className="h-3.5 w-3.5" />
                    1 Chord Away ({missingChords[0]})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                    <Lock className="h-3.5 w-3.5" />
                    Needs {missingChords.length} chords
                  </span>
                )}

                <span className="inline-flex items-center gap-1 font-semibold text-brand-700 dark:text-brand-400">
                  Play <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* 1 Chord Away Unlockable Strip when Playable Filter is Active */}
      {playableOnly && filteredResult.oneAway.length > 0 && (
        <section
          data-testid="one-chord-away-section"
          className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-amber-800 dark:text-amber-300">
            1 Chord Away — Quick Unlocks
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredResult.oneAway.map(({ song, missingChords }) => (
              <div
                key={song.id}
                className="rounded-xl border border-amber-500/30 bg-white dark:bg-surface-900 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-sm">{song.title}</div>
                  <div className="text-xs text-amber-800 dark:text-amber-300">
                    Learn <strong>{missingChords[0]}</strong> to unlock
                  </div>
                </div>
                <Link
                  href="/chords"
                  className="min-h-[44px] px-3.5 rounded-xl border border-amber-600/40 dark:border-amber-500/40 text-xs font-semibold flex items-center"
                >
                  Learn {missingChords[0]}
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Custom ChordPro Importer Modal */}
      {importOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import Custom ChordPro"
          onClick={() => setImportOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCustomImport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-surface-900 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Import Custom ChordPro Song</h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Close import modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-surface-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {importError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
              >
                {importError}
              </div>
            )}

            <textarea
              id="custom-chordpro-content"
              name="customChordProContent"
              aria-label="ChordPro song text"
              value={customContent}
              onChange={(e) => setCustomContent(e.target.value)}
              rows={9}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-surface-950 p-3 font-mono text-xs"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={importing}
                className="min-h-[44px] px-5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {importing ? "Importing..." : "Save to My Library"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
