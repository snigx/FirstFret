# FirstFret — End-to-End Code & Functionality Review (Round 4)

**Review Date:** 2026-12-01  
**Scope:** Post-Phase 8 (`F8–F19`) & Post-Round 3 End-to-End Code Review (dependencies, security, APIs, audio/DSP lifecycles) and Deep Functionality/UX Review across all V1, V2, and V2.5 routes  
**Previous Review Status:** All 6 Round 3 items (`error.tsx`/`global-error.tsx`, `loading.tsx` + `pendingHref`, `unstable_cache` + `cache()` + `BCRYPT_ROUNDS=10`, duplicate switcher removal on signed-in pages, Tuner horizontal pitch ribbon redesign, Chord Library sorting + categories + pagination, and Settings collapsible Change Password with eye toggles) were verified implemented. Prior comments were cleared per review policy.  
**Status:** Action Required — Fix the `2 P0`, `5 P1`, and `2 P2` items below, add regression tests, verify `typecheck` / `lint` / `test:unit` / `build` / `test:e2e`, and log in `ITERATION_LOG.md`.

---

## P0 — Critical (Deploy Blocker & Broken API Contract)

### 1. `package.json` Missing 9 Required Production Dependencies & Vercel Build Scripts
- **File:** `package.json`
- **Issue:** `package.json` was inadvertently reset to Phase 2 dependencies and is missing packages actively imported in `src/`:
  - `@tombatossals/chords-db`, `svguitar`, `tonal`, `vexflow` (Phases 3–4)
  - `fft.js`, `ts-fsrs` (Phase 7 — pin `ts-fsrs` to `^5.4.2` for Node 22 compatibility)
  - `@spotify/basic-pitch`, `@tensorflow/tfjs` (imported directly by `src/workers/basic-pitch-worker.ts`), `signalsmith-stretch` (Phase 8)
  - Scripts `"postinstall": "prisma generate"` and `"vercel-build": "prisma generate && prisma migrate deploy && npm run build:worklet && next build"` were also dropped.
  - Builds currently pass locally only because `node_modules` already contains those packages; any clean `npm install` or Vercel deployment will immediately fail.
- **Actionable Fix:** Restore all 9 MIT / Apache-2.0 dependencies with exact installed versions from `package-lock.json` plus the `postinstall` and `vercel-build` scripts in `package.json`, verify zero copyleft packages, and confirm `npm run build` succeeds.

### 2. `ChordChromagramDrill` Sends Invalid Payload to `POST /api/drills/records` (Silent HTTP 400)
- **Files:** `src/components/ChordChromagramDrill.tsx` (lines 163–178) & `src/app/api/drills/records/route.ts` (lines 8–24)
- **Issue:** `saveScore()` posts `{ drillType: "CHORD_CHROMAGRAM", instrument, score, targetChords: candidates.slice(0, 6), bpm: 72, accuracyPct: pct, durationSec: 60 }`. However, `createDrillSchema` requires `targetKey: z.string().trim().min(1).max(64)`. Because `targetKey` is missing, clicking **"Log Session Accuracy"** always fails with HTTP `400 Bad Request`, and the UI shows no error message.
- **Actionable Fix:** Pass `targetKey: candidates.slice(0, 6).join("-")` (removing unsupported `targetChords`/`durationSec` fields), surface an inline error banner if `!res.ok`, and add a Playwright or API regression test verifying `POST /api/drills/records` returns `201` for `CHORD_CHROMAGRAM`.

---

## P1 — High (Gameplay/UX Defects & Audio/Memory Leaks)

### 3. "No Guitar?" Fretboard Sprint Gives Away Every Answer on the Fretboard
- **Files:** `src/components/FretboardClient.tsx` (line 487) & `src/components/FullNeckFretboard.tsx` (lines 167–209)
- **Issue:** In `"No Guitar?" Sprint` mode, `FretboardClient` renders `<FullNeckFretboard displayMode="notes" ... />`. Because `FullNeckFretboard` draws `cell.noteName` (`C`, `C#`, `D`, `G`, etc.) inside every fret dot, every quiz prompt (*"Find note G on String 4"*) is visibly answered right on the fretboard!
- **Actionable Fix:** Add a `hideLabels?: boolean` prop (or `"hidden"` mode) to `FullNeckFretboard` so Sprint mode renders clean blank dots on frets 1–15 (keeping the sticky open-string labels) and briefly reveals only the tapped cell's note name on click. Keep `data-testid="fretboard-cell-{string}-{fret}"` intact for E2E tests.

### 4. `ChordChromagramDrill` Missing Mic Abort Guard, `noMicMode` Check & Metronome Dock Pause
- **File:** `src/components/ChordChromagramDrill.tsx` (lines 96–143)
- **Issue:**
  1. Unlike `TunerClient` and `RhythmTrainerClient`, `startMic()` has no `micSeqRef` / `isMountedRef` guard — if the user clicks Stop or navigates away while `getUserMedia()` or `audioWorklet.addModule()` is pending, the acquired `MediaStreamTrack`s and `AudioContext` leak open.
  2. Does not check `useAppStore((s) => s.noMicMode)` (allows mic activation even when No-Mic Mode is enabled in Settings).
  3. Does not call `useMetronomeStore.getState().stop()` on start.
- **Actionable Fix:** Add `micSeqRef` + `isMountedRef` stale-request cleanup mirroring `TunerClient`, honor `noMicMode` with an explanatory note, and stop the global Metronome Dock when starting the chromagram mic.

### 5. `PracticeJournalClient` Leaks Object URLs & Leaves Stale Compare / Solo Review State on Instrument Switch
- **File:** `src/components/PracticeJournalClient.tsx` (lines 89–130, 277)
- **Issue:**
  1. `pendingBlob.objectUrl` is never revoked on component unmount or after `saveTake()` succeeds (`setPendingBlob(null)` leaks the blob URL).
  2. Switching Guitar ↔ Ukulele in `AppShell` does not reset `compareAId`, `compareBId`, or `soloReview`. If `compareAId` still holds a Guitar clip ID after switching to Ukulele, `instrumentEntries.find(...)` returns `null` and the Side-by-Side Compare player renders empty until manually re-selected; `soloReview` also overlays Guitar MIDI notes onto a 4-string Ukulele fretboard.
- **Actionable Fix:** Track `pendingBlobUrlRef` and revoke it in unmount cleanup and after `saveTake()`; reset `compareAId`, `compareBId`, and `soloReview` in a `useEffect` whenever `instrument` changes (selecting the first/last entries of the newly active instrument).

### 6. `LocalLooperClient` Audio Collision With Metronome Dock & Missing File Size Guard
- **File:** `src/components/LocalLooperClient.tsx` (lines 95–135)
- **Issue:**
  1. `handleTogglePlay()` does not call `useMetronomeStore.getState().stop()`, so the Local Audio Slow-Downer and global Metronome Dock play simultaneously.
  2. `handleLoadBlobOrFile()` reads any selected file directly into `AudioContext.decodeAudioData()` with no size check (large lossless files >50 MB can crash mobile Safari tabs).
- **Actionable Fix:** Call `useMetronomeStore.getState().stop()` before `engine.play()`, and reject files larger than `50 MB` with a clear inline error message before decoding.

### 7. `RhythmTrainerClient` 4-Click Calibration Leaks Timer/AudioContext & Overwrites Offset on 0 Onsets
- **File:** `src/components/RhythmTrainerClient.tsx` (lines 255–300)
- **Issue:**
  1. `run4ClickCalibration()` creates a standalone `AudioContext` and a `3100 ms` `setTimeout` without storing or cleaning them up on unmount.
  2. If the user runs calibration without the mic enabled and doesn't tap, `calibrationOnsetsRef.current` is empty (`[]`), yet the callback still overwrites `audioLatencyOffsetMs` in state, `localStorage`, and `/api/me/settings` with `0` and displays `"Loopback calibrated: 0 ms offset saved."`
- **Actionable Fix:** Store the calibration timer ID and `AudioContext` in refs and clean them up on unmount; if `calibrationOnsetsRef.current.length < 2`, abort without overwriting saved latency and prompt the user to enable the mic or tap on all 4 clicks.

---

## P2 — Medium (Navigation Ergonomics & Storage Hardening)

### 8. Desktop Sidebar Clips Bottom Controls on 720–800 px Height Screens & Mobile "More" Menu Lacks Pending State
- **File:** `src/components/AppShell.tsx` (lines 139–175, 253–296)
- **Issue:**
  1. With 11 nav links (`Home` through `Settings`), `<nav className="flex-1 space-y-1">` inside the fixed desktop `<aside>` lacks `overflow-y-auto min-h-0`, causing the footer (user profile, theme toggle, **Log out**) to clip off-screen on shorter laptop screens (`1280×720` / `1440×800`).
  2. Links inside `mobile-more-nav-menu` do not call `setPendingHref(href)` on click, so Phone/iPad users don't see immediate navigation feedback when opening Practice, Jam Tracks, Fretboard, Journal, or Ear Training.
- **Actionable Fix:** Add `overflow-y-auto min-h-0 pr-1` to the desktop sidebar `<nav>` and wire `if (href !== pathname) setPendingHref(href)` into the mobile `"More"` menu links.

### 9. Practice Journal Uploads Use `audio-samples` Bucket Instead of Dedicated Private `journal` Bucket
- **Files:** `src/lib/journal-local-storage.ts` (lines 105–145), `src/lib/storage.ts`, `src/app/api/journal/route.ts` (line 125)
- **Issue:** `createSignedJournalUpload`, `getJournalSignedPlaybackUrl`, and `deleteJournalStoredObject` target the `"audio-samples"` bucket instead of the dedicated private `"journal"` bucket specified in `PRD.md` Section 11.2, and `POST /api/journal` persists client-supplied `sizeBytes` without verifying actual stored bytes in local fallback mode.
- **Actionable Fix:** Use `"journal"` as the Supabase Storage bucket (keep `"audio-samples"` strictly for public Soundfont assets) and verify/clamp `sizeBytes` against the stored file size in local fallback mode.
