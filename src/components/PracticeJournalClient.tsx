"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Wand2,
} from "lucide-react";
import {
  analyzeSoloRecordingInWorker,
  mapSoloNotesToFretboardOverlays,
  type SoloMidiNote,
} from "@/audio/basic-pitch-client";
import { buildFretboardMatrix } from "@/core/scales/fretboard";
import {
  JOURNAL_MAX_BYTES,
  JOURNAL_MAX_CLIPS,
  JOURNAL_MAX_DURATION_SEC,
  selectJournalRecorderMimeType,
  type JournalMediaType,
  type JournalMilestoneTag,
} from "@/core/journal/quota";
import { getDefaultTuningId, type InstrumentKey } from "@/core/tunings/presets";
import { useAppStore } from "@/store/useAppStore";
import { FullNeckFretboard } from "./FullNeckFretboard";

export interface JournalEntryDto {
  id: string;
  instrument: InstrumentKey;
  mediaType: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  milestoneTag: string;
  chordOrSongRef: string | null;
  bpm: number | null;
  notes: string | null;
  createdAt: string;
  playbackUrl: string;
}

interface PracticeJournalClientProps {
  initialInstrument: InstrumentKey;
  initialEntries: JournalEntryDto[];
  initialQuota: {
    usedClips: number;
    usedBytes: number;
    maxClips: number;
    maxBytes: number;
  };
  initialSuggestedMilestone: JournalMilestoneTag;
}

export function PracticeJournalClient({
  initialInstrument,
  initialEntries,
  initialQuota,
  initialSuggestedMilestone,
}: PracticeJournalClientProps) {
  const storeHydrated = useAppStore((s) => s.hydrated);
  const storeInstrument = useAppStore((s) => s.activeInstrument);
  const handedness = useAppStore((s) => s.handedness);
  const instrument = storeHydrated ? storeInstrument : initialInstrument;

  const [entries, setEntries] = useState<JournalEntryDto[]>(initialEntries);
  const [quota, setQuota] = useState(initialQuota);
  const [mediaType, setMediaType] = useState<JournalMediaType>("AUDIO");
  const [milestoneTag, setMilestoneTag] = useState<JournalMilestoneTag>(
    initialSuggestedMilestone
  );
  const [chordOrSongRef, setChordOrSongRef] = useState("C ↔ Am");
  const [bpmInput, setBpmInput] = useState("80");
  const [notes, setNotes] = useState("");

  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pendingBlob, setPendingBlob] = useState<{
    blob: Blob;
    mediaType: JournalMediaType;
    mimeType: string;
    durationSeconds: number;
    objectUrl: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Side-by-side A/B Compare slots
  const [compareAId, setCompareAId] = useState<string>("");
  const [compareBId, setCompareBId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  // F19 BasicPitch Solo-to-MIDI Post-Take Review
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [soloReview, setSoloReview] = useState<{
    entryId: string;
    title: string;
    notes: SoloMidiNote[];
  } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);
  const pendingBlobUrlRef = useRef<string | null>(null);
  const prevInstrumentRef = useRef<InstrumentKey>(instrument);
  const isMountedRef = useRef(true);
  const recSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    setHydrated(true);
    return () => {
      isMountedRef.current = false;
      recSeqRef.current += 1;
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors during unmount
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (pendingBlobUrlRef.current) {
        URL.revokeObjectURL(pendingBlobUrlRef.current);
        pendingBlobUrlRef.current = null;
      }
    };
  }, []);

  const instrumentEntries = useMemo(
    () => entries.filter((e) => e.instrument === instrument),
    [entries, instrument]
  );

  useEffect(() => {
    if (prevInstrumentRef.current !== instrument) {
      prevInstrumentRef.current = instrument;
      setSoloReview(null);
      setAnalysisError(null);
      if (instrumentEntries.length >= 2) {
        setCompareBId(instrumentEntries[0].id);
        setCompareAId(instrumentEntries[instrumentEntries.length - 1].id);
      } else if (instrumentEntries.length === 1) {
        setCompareAId(instrumentEntries[0].id);
        setCompareBId(instrumentEntries[0].id);
      } else {
        setCompareAId("");
        setCompareBId("");
      }
      return;
    }

    if (instrumentEntries.length >= 2) {
      if (!compareBId) setCompareBId(instrumentEntries[0].id);
      if (!compareAId) {
        setCompareAId(instrumentEntries[instrumentEntries.length - 1].id);
      }
    } else if (instrumentEntries.length === 1) {
      setCompareAId(instrumentEntries[0].id);
      setCompareBId(instrumentEntries[0].id);
    }
  }, [instrument, instrumentEntries, compareAId, compareBId]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  }, []);

  async function startRecording() {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (pendingBlobUrlRef.current) {
      URL.revokeObjectURL(pendingBlobUrlRef.current);
      pendingBlobUrlRef.current = null;
    }
    if (pendingBlob?.objectUrl) {
      URL.revokeObjectURL(pendingBlob.objectUrl);
      setPendingBlob(null);
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorMsg("Microphone recording is unavailable in this browser or requires HTTPS. Check browser site permissions and try again.");
      return;
    }

    const captureType = mediaType;
    const seq = ++recSeqRef.current;
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video:
          captureType === "VIDEO"
            ? { width: { ideal: 854 }, height: { ideal: 480 }, frameRate: { ideal: 24 } }
            : false,
      });

      if (!isMountedRef.current || recSeqRef.current !== seq) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const selectedMime = selectJournalRecorderMimeType(
        (m) => MediaRecorder.isTypeSupported(m),
        captureType
      );
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported(selectedMime)
          ? selectedMime
          : undefined,
        audioBitsPerSecond: 48_000,
        ...(captureType === "VIDEO" ? { videoBitsPerSecond: 500_000 } : {}),
      });

      chunksRef.current = [];
      startedAtRef.current = Date.now();
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        if (!isMountedRef.current) return;
        const durationSeconds = Math.max(
          1,
          Math.min(
            JOURNAL_MAX_DURATION_SEC,
            Math.round((Date.now() - startedAtRef.current) / 1000)
          )
        );
        const finalMime = recorder.mimeType || selectedMime;
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (pendingBlobUrlRef.current) {
          URL.revokeObjectURL(pendingBlobUrlRef.current);
        }
        const objectUrl = URL.createObjectURL(blob);
        pendingBlobUrlRef.current = objectUrl;
        setPendingBlob({
          blob,
          mediaType: captureType,
          mimeType: finalMime,
          durationSeconds,
          objectUrl,
        });
      };

      streamRef.current = stream;
      recorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);

      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= JOURNAL_MAX_DURATION_SEC) {
          stopRecording();
        }
      }, 250);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (isMountedRef.current) {
        setErrorMsg("Microphone/camera permission was denied or no input device was detected. Allow access in your browser site settings and try again.");
      }
    }
  }

  async function saveTake(
    blobInput?: {
      blob: Blob;
      mediaType?: JournalMediaType;
      mimeType: string;
      durationSeconds: number;
    }
  ) {
    const target = blobInput ?? pendingBlob;
    if (!target) return;
    const effectiveMediaType = target.mediaType ?? mediaType;
    const rawBpm = bpmInput.trim() ? Number(bpmInput) : null;
    const parsedBpm =
      rawBpm !== null && Number.isFinite(rawBpm)
        ? Math.max(30, Math.min(240, Math.round(rawBpm)))
        : null;

    setUploading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const urlRes = await fetch("/api/journal/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          mediaType: effectiveMediaType,
          mimeType: target.mimeType,
          sizeBytes: target.blob.size,
          durationSeconds: target.durationSeconds,
        }),
      });
      const urlData = await urlRes.json().catch(() => null);
      if (!urlRes.ok || !urlData) {
        setErrorMsg(urlData?.error || "Unable to prepare upload.");
        return;
      }

      if (urlData.mode === "supabase-signed") {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (!supabaseUrl || !supabaseKey) {
          setErrorMsg("Supabase client configuration missing.");
          return;
        }
        const { createClient } = await import("@supabase/supabase-js");
        const supabase = createClient(supabaseUrl, supabaseKey);
        const { error: uploadErr } = await supabase.storage
          .from(urlData.bucket)
          .uploadToSignedUrl(urlData.path, urlData.token, target.blob, {
            contentType: target.mimeType,
            cacheControl: "31536000",
          });
        if (uploadErr) {
          setErrorMsg(uploadErr.message);
          return;
        }
      } else {
        const putRes = await fetch(urlData.signedUrl, {
          method: "PUT",
          headers: {
            "Content-Type": target.mimeType,
            "x-upload-token": urlData.token,
          },
          body: target.blob,
        });
        if (!putRes.ok) {
          const putData = await putRes.json().catch(() => null);
          setErrorMsg(putData?.error || "Local signed upload failed.");
          return;
        }
      }

      const saveRes = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument,
          mediaType: effectiveMediaType,
          storagePath: urlData.path,
          mimeType: target.mimeType,
          sizeBytes: target.blob.size,
          durationSeconds: target.durationSeconds,
          milestoneTag,
          chordOrSongRef: chordOrSongRef || null,
          bpm: parsedBpm,
          notes: notes || null,
        }),
      });
      const saveData = await saveRes.json().catch(() => null);
      if (!saveRes.ok || !saveData) {
        setErrorMsg(saveData?.error || "Unable to save journal entry.");
        return;
      }

      setEntries((prev) => [saveData.entry, ...prev]);
      setQuota(saveData.quota);
      if (pendingBlobUrlRef.current) {
        URL.revokeObjectURL(pendingBlobUrlRef.current);
        pendingBlobUrlRef.current = null;
      }
      setPendingBlob(null);
      setNotes("");
      setSuccessMsg("Practice take saved to your Journal!");
    } catch {
      setErrorMsg("Network error while saving recording.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteEntry(id: string) {
    if (deletingId) return;
    const removed = entries.find((e) => e.id === id);
    if (!removed) return;
    setDeletingId(id);
    setErrorMsg(null);
    const remaining = entries.filter((e) => e.id !== id);
    const remainingForInstrument = remaining.filter(
      (e) => e.instrument === instrument
    );

    // Unmount <audio>/<video> elements immediately before server file deletion prevents stray range 404s
    setEntries(remaining);
    if (soloReview?.entryId === id) {
      setSoloReview(null);
      setAnalysisError(null);
    }
    if (compareAId === id) {
      setCompareAId(
        remainingForInstrument[remainingForInstrument.length - 1]?.id ?? ""
      );
    }
    if (compareBId === id) {
      setCompareBId(remainingForInstrument[0]?.id ?? "");
    }
    setQuota((q) => ({
      ...q,
      usedClips: Math.max(0, q.usedClips - 1),
      usedBytes: Math.max(0, q.usedBytes - removed.sizeBytes),
    }));

    try {
      const res = await fetch(`/api/journal/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Unable to delete take.");
      }
    } catch (err) {
      setEntries((prev) => [removed, ...prev]);
      setQuota((q) => ({
        ...q,
        usedClips: q.usedClips + 1,
        usedBytes: q.usedBytes + removed.sizeBytes,
      }));
      setErrorMsg(
        err instanceof Error ? err.message : "Network error while deleting take."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const compareA = instrumentEntries.find((e) => e.id === compareAId) ?? null;
  const compareB = instrumentEntries.find((e) => e.id === compareBId) ?? null;

  const soloReviewMatrix = useMemo(
    () =>
      buildFretboardMatrix({
        instrument,
        tuningId: getDefaultTuningId(instrument),
        root: "C",
        scaleId: "chromatic",
        fretCount: 15,
      }),
    [instrument]
  );

  const soloReviewOverlays = useMemo(
    () =>
      soloReview
        ? mapSoloNotesToFretboardOverlays(soloReview.notes, soloReviewMatrix)
        : [],
    [soloReview, soloReviewMatrix]
  );

  async function runSoloMidiAnalysis(
    entryId: string,
    title: string,
    source: Blob | string
  ) {
    setAnalyzingId(entryId);
    setAnalysisProgress(0);
    setAnalysisError(null);
    try {
      let audioBlob: Blob;
      if (typeof source === "string") {
        const res = await fetch(source);
        if (!res.ok) {
          throw new Error("Could not fetch saved take for analysis.");
        }
        audioBlob = await res.blob();
      } else {
        audioBlob = source;
      }

      const notes = await analyzeSoloRecordingInWorker(audioBlob, (pct) => {
        setAnalysisProgress(pct);
      });
      setSoloReview({ entryId, title, notes });
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : "Failed to analyze recording."
      );
    } finally {
      setAnalyzingId(null);
    }
  }

  return (
    <div
      data-testid="journal-root"
      data-hydrated={hydrated ? "true" : "false"}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Day 1 vs. Day 30 Practice Journal
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Audio-first 30-second milestone snapshots ({instrument === "GUITAR" ? "Guitar" : "Ukulele"}) — hear real progress over plateaus.
          </p>
        </div>

        <div
          data-testid="journal-quota-meter"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 px-4 py-2.5 text-xs font-semibold"
        >
          {quota.usedClips} / {JOURNAL_MAX_CLIPS} clips ·{" "}
          {(quota.usedBytes / (1024 * 1024)).toFixed(2)} /{" "}
          {(JOURNAL_MAX_BYTES / (1024 * 1024)).toFixed(0)} MB free
        </div>
      </div>

      {/* Milestone Prompt Banner */}
      <div className="rounded-2xl border border-brand-500/35 bg-brand-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-brand-700 dark:text-brand-300 font-semibold">
          <Sparkles className="h-4 w-4" />
          <span>
            Suggested Milestone Snapshot:{" "}
            <strong>{milestoneTag.replace("_", " ")}</strong> (30s cap)
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["AUDIO", "VIDEO"] as JournalMediaType[]).map((mt) => (
            <button
              key={mt}
              type="button"
              onClick={() => setMediaType(mt)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                mediaType === mt
                  ? "border-brand-500 bg-brand-500 text-white"
                  : "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {mt === "AUDIO" ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <Video className="h-3.5 w-3.5" />
              )}
              <span>{mt === "AUDIO" ? "Audio-First (~150KB)" : "Milestone Video (480p)"}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Recorder Studio */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            id="journal-milestone-tag"
            name="journalMilestoneTag"
            aria-label="Milestone Tag"
            value={milestoneTag}
            onChange={(e) => setMilestoneTag(e.target.value as JournalMilestoneTag)}
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-800 px-3 text-sm"
          >
            <option value="DAY_1">Day 1 Baseline</option>
            <option value="DAY_7">Day 7 Check-In</option>
            <option value="DAY_30">Day 30 Progress</option>
            <option value="DAY_90">Day 90 Milestone</option>
            <option value="CUSTOM">Custom Practice Take</option>
          </select>

          <input
            id="journal-chord-ref"
            name="journalChordRef"
            type="text"
            aria-label="Chord or Song Reference"
            value={chordOrSongRef}
            onChange={(e) => setChordOrSongRef(e.target.value)}
            placeholder="Chord / Song (e.g. G ↔ D @ 70 BPM)"
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm"
          />

          <input
            id="journal-bpm"
            name="journalBpm"
            type="number"
            aria-label="Take BPM"
            min={30}
            max={240}
            value={bpmInput}
            onChange={(e) => setBpmInput(e.target.value)}
            placeholder="BPM (optional)"
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm"
          />
        </div>

        <input
          id="journal-notes"
          name="journalNotes"
          type="text"
          aria-label="Session Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note (e.g. Focused on keeping anchor Ring finger down on B3)..."
          className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 text-sm"
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="journal-record-btn"
            onClick={() => (recording ? stopRecording() : void startRecording())}
            className={`min-h-[48px] px-5 rounded-xl font-semibold text-sm flex items-center gap-2 ${
              recording ? "bg-red-500 text-white" : "bg-brand-500 text-white"
            }`}
          >
            {recording ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>
              {recording
                ? `Stop (${elapsedSec}s / ${JOURNAL_MAX_DURATION_SEC}s)`
                : "Record 30s Take"}
            </span>
          </button>

          {pendingBlob && (
            <button
              type="button"
              data-testid="journal-save-take-btn"
              disabled={uploading}
              onClick={() => void saveTake()}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-sm flex items-center gap-2"
            >
              <Upload className="h-4 w-4" />
              <span>{uploading ? "Uploading..." : "Save Take to Journal"}</span>
            </button>
          )}
        </div>

        {pendingBlob && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-surface-950 p-3 space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Preview Take ({pendingBlob.durationSeconds}s ·{" "}
              {Math.max(1, Math.round(pendingBlob.blob.size / 1024))} KB)
            </div>
            {pendingBlob.mediaType === "VIDEO" ? (
              <video
                src={pendingBlob.objectUrl}
                controls
                className="w-full max-h-60 rounded-lg"
              />
            ) : (
              <audio src={pendingBlob.objectUrl} controls className="w-full" />
            )}
            <button
              type="button"
              data-testid="analyze-pending-solo-btn"
              disabled={analyzingId !== null}
              onClick={() =>
                void runSoloMidiAnalysis(
                  "pending",
                  chordOrSongRef || "Draft Take",
                  pendingBlob.blob
                )
              }
              className="min-h-[44px] px-4 rounded-xl border border-brand-500/40 bg-brand-500/15 hover:bg-brand-500/25 text-brand-700 dark:text-brand-300 text-xs font-semibold flex items-center gap-2"
            >
              <Wand2 className="h-4 w-4" />
              <span>
                {analyzingId === "pending"
                  ? `Transcribing Solo (${analysisProgress}%)...`
                  : "Analyze Solo (BasicPitch MIDI)"}
              </span>
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            data-testid="journal-error-banner"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div
            data-testid="journal-saved-banner"
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{successMsg}</span>
          </div>
        )}
      </section>

      {/* Side-by-Side A/B Compare */}
      {instrumentEntries.length >= 1 && (
        <section
          data-testid="journal-ab-compare"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-5 space-y-4"
        >
          <h2 className="text-lg font-bold">Side-by-Side Progress Compare</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { id: "a", label: "Baseline (Take A)", selectedId: compareAId, setId: setCompareAId, entry: compareA },
              { id: "b", label: "Latest (Take B)", selectedId: compareBId, setId: setCompareBId, entry: compareB },
            ].map((slot) => (
              <div
                key={slot.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-surface-950/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                    {slot.label}
                  </span>
                  <select
                    id={`journal-compare-${slot.id}`}
                    name={`journalCompare_${slot.id}`}
                    aria-label={slot.label}
                    value={slot.selectedId}
                    onChange={(e) => slot.setId(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-900 px-2.5 text-xs"
                  >
                    {instrumentEntries.map((ent) => (
                      <option key={ent.id} value={ent.id}>
                        {ent.milestoneTag.replace("_", " ")} · {ent.chordOrSongRef || "Take"} (
                        {new Date(ent.createdAt).toLocaleDateString()})
                      </option>
                    ))}
                  </select>
                </div>
                {slot.entry && (
                  slot.entry.mediaType === "VIDEO" ? (
                    <video
                      src={slot.entry.playbackUrl}
                      controls
                      className="w-full max-h-48 rounded-lg"
                    />
                  ) : (
                    <audio src={slot.entry.playbackUrl} controls className="w-full" />
                  )
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recorded Clips Timeline */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Saved Practice Takes ({instrumentEntries.length})</h2>
        {instrumentEntries.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-6 text-sm text-slate-600 dark:text-slate-400">
            No clips recorded for {instrument.toLowerCase()} yet. Hit Record above to capture your Day 1 benchmark!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {instrumentEntries.map((entry) => (
              <div
                key={entry.id}
                data-testid={`journal-entry-${entry.id}`}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-surface-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-400 text-xs font-bold">
                      {entry.milestoneTag.replace("_", " ")}
                    </span>
                    <div className="font-semibold text-sm mt-1">
                      {entry.chordOrSongRef || "Practice Take"}
                      {entry.bpm ? ` · ${entry.bpm} BPM` : ""}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {entry.durationSeconds}s · {Math.max(1, Math.round(entry.sizeBytes / 1024))} KB
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete take"
                    disabled={deletingId === entry.id}
                    onClick={() => void deleteEntry(entry.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 hover:border-red-500 disabled:opacity-40 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {entry.mediaType === "VIDEO" ? (
                  <video src={entry.playbackUrl} controls className="w-full max-h-48 rounded-lg" />
                ) : (
                  <audio src={entry.playbackUrl} controls className="w-full" />
                )}
                {entry.notes && <p className="text-xs text-slate-600 dark:text-slate-400">{entry.notes}</p>}
                <button
                  type="button"
                  data-testid={`analyze-solo-btn-${entry.id}`}
                  disabled={analyzingId !== null}
                  onClick={() =>
                    void runSoloMidiAnalysis(
                      entry.id,
                      entry.chordOrSongRef || entry.milestoneTag,
                      entry.playbackUrl
                    )
                  }
                  className="min-h-[44px] px-3.5 rounded-xl border border-brand-500/40 bg-brand-500/10 hover:bg-brand-500/20 text-brand-700 dark:text-brand-300 text-xs font-semibold flex items-center gap-2"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>
                    {analyzingId === entry.id
                      ? `Transcribing Solo (${analysisProgress}%)...`
                      : "Analyze Solo (MIDI Review)"}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* F19 Post-Take Solo-to-MIDI Review Panel */}
      {(analysisError || soloReview) && (
        <section
          data-testid="solo-midi-review-panel"
          className="rounded-2xl border border-brand-500/35 bg-white dark:bg-surface-900 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">
                Post-Take Solo-to-MIDI Review {soloReview ? `— ${soloReview.title}` : ""}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Transcribed asynchronously in a lazy-loaded @spotify/basic-pitch Web Worker (pitch-bends highlighted in orange).
              </p>
            </div>
            {soloReview && (
              <span className="text-xs font-mono font-bold text-brand-700 dark:text-brand-400">
                {soloReview.notes.length} notes detected
              </span>
            )}
          </div>

          {analysisError && (
            <p className="text-xs text-red-600 dark:text-red-400">{analysisError}</p>
          )}

          {soloReview && (
            <>
              {soloReview.notes.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  No pitched solo notes above threshold detected in this clip (silence or percussive strum only).
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {soloReview.notes.slice(0, 32).map((n, idx) => (
                    <span
                      key={`${n.startTimeSeconds}-${n.pitchMidi}-${idx}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-surface-800 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                    >
                      <strong>{n.noteName}</strong> @{n.startTimeSeconds.toFixed(2)}s
                      {Math.abs(n.bendMaxSemitones) >= 0.35
                        ? ` (${n.bendMaxSemitones > 0 ? "+" : ""}${n.bendMaxSemitones}st bend)`
                        : ""}
                    </span>
                  ))}
                </div>
              )}

              <FullNeckFretboard
                matrix={soloReviewMatrix}
                displayMode="notes"
                leftHanded={handedness === "LEFT"}
                highlightedChordTones={soloReviewOverlays}
              />
            </>
          )}
        </section>
      )}
    </div>
  );
}
