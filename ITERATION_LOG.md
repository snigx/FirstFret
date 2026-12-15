# FirstFret — AI Implementation Iteration Log

This file records every implementation iteration in chronological order per `PRD.md` Section 10.

## Iteration 01 — 2026-11-29 23:45
- **Agent / Author**: Gemini (Task Mode)
- **PRD Reference**: Phase 1 — Foundation, Hosting/Supabase Setup, Email/Password Auth & Data Layer (`PRD.md` v1.4)
- **What Was Added / Changed**:
  - Scaffolded Next.js 15 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS + PWA manifest (`public/manifest.json`) configured for Vercel deployment.
  - Added full Prisma schema (`prisma/schema.prisma`) configured for Supabase PostgreSQL (`DATABASE_URL` transaction pooler + `DIRECT_URL` direct migrations) covering `User`, `Session`, `UserSettings`, `InstrumentProfile`, `Lesson`, `UserLessonProgress`, `KnownChord`, `SkillMastery`, `PracticeSession`, `DrillRecord`, `Song`, `UserSongProgress`, and `EarTrainingScore`, plus idempotent starter seed (`prisma/seed.ts`).
  - Implemented Email + Password-only authentication (`src/lib/auth.ts`, `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/change-password`) using `bcryptjs` (cost 12), SHA-256 hashed HTTP-only `ff_session` DB sessions, and login rate limiting.
  - Added Supabase Storage media adapter (`src/lib/storage.ts`) supporting `images`, `audio-samples`, and `lesson-videos` buckets with optional Cloudflare R2 CDN override (`NEXT_PUBLIC_MEDIA_CDN_URL`).
  - Built user settings & instrument profile endpoints (`/api/me`, `/api/me/settings`, `/api/me/profile/[instrument]`) and pure TS Guitar/Ukulele tuning presets (`src/core/tunings/presets.ts`).
  - Built responsive Dark Mode UI across Phone (`360–767px` fixed bottom tab bar + safe-area padding), iPad (`768–1199px`), and Laptop (`1200px+` persistent sidebar): Landing Page (`/`), `/signup`, `/login`, 3-step `/onboarding` (Instrument + Ukulele type, Right/Left-Handed, 3-tier Level), `/dashboard`, and `/settings`.
  - Added Vitest unit tests (`src/tests/unit/auth.test.ts`) and Playwright E2E tests (`src/tests/e2e/onboarding.spec.ts`) covering auth, onboarding, and Phone/iPad/Laptop overflow checks.
- **Files Created / Modified**:
  - `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `.env.example`, `.gitignore`, `public/manifest.json`
  - `prisma/schema.prisma`, `prisma/seed.ts`
  - `src/core/tunings/presets.ts`, `src/lib/prisma.ts`, `src/lib/auth.ts`, `src/lib/storage.ts`, `src/store/useAppStore.ts`
  - `src/app/api/auth/{signup,login,logout,change-password}/route.ts`, `src/app/api/me/route.ts`, `src/app/api/me/settings/route.ts`, `src/app/api/me/profile/[instrument]/route.ts`
  - `src/app/{layout,globals,page}.tsx`, `src/app/{signup,login,onboarding,dashboard,settings}/page.tsx`, `src/components/{AppShell,SettingsClient}.tsx`
  - `vitest.config.ts`, `playwright.config.ts`, `src/tests/unit/auth.test.ts`, `src/tests/e2e/onboarding.spec.ts`, `ITERATION_LOG.md`
- **Tests & Verification Run**:
  - `npm run test:unit`: **Not executed in sandbox** (`node`/`npm` was not available on the sandbox shell PATH).
  - `npm run test:e2e`: **Not executed in sandbox** (requires Node.js + `.env` with Supabase `DATABASE_URL` and `DIRECT_URL`).
- **Known Gaps / Next Iteration Handoff**:
  - Run `npm install`, populate `.env` from `.env.example` with Supabase credentials, run `npx prisma migrate dev && npm run db:seed`, and verify `npm run typecheck`, `npm run test:unit`, and `npm run test:e2e` pass before beginning **Phase 2 (Web Audio Core: Guitar & Ukulele Tuner + Precision Metronome)**.

## Iteration 02 — 2026-11-30 00:42
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 1 Verification & Finalization — Foundation, Supabase Setup, Email/Password Auth & Responsive Shell (`PRD.md` v1.4 Section 9 Phase 1)
- **What Was Added / Changed**:
  - Installed all project dependencies (`npm install`), generated Prisma Client (`v6.19.3`), and installed Playwright Chromium (`v1255`).
  - Configured `.env` for Supabase PostgreSQL (`DATABASE_URL` pooled `6543` + `DIRECT_URL` session `5432`) and applied initial Prisma migration `20261129185536_init` plus idempotent starter seed (`7` lessons, `2` starter songs).
  - Added `.eslintrc.json` (`next/core-web-vitals`, `next/typescript`) for non-interactive linting.
  - Enforced `44×44 px` minimum touch targets on mobile/tablet instrument switcher (`src/components/AppShell.tsx`) and password visibility toggles (`src/app/signup/page.tsx`, `src/app/login/page.tsx`).
  - Added a mobile/tablet-accessible **Log out** control in `src/components/SettingsClient.tsx`.
  - Added server-side session and onboarding guards in `src/app/onboarding/page.tsx` with client wizard extracted to `src/components/OnboardingClient.tsx`.
  - Improved `src/lib/auth.ts` (`getSessionAccount()` lightweight query for session checks, HTTPS-aware `Secure` cookie flag for local `next start` compatibility, constant-time dummy hash check on unknown login email) and added malformed JSON guards across `/api/auth/*` and `/api/me/*`.
  - Fixed auth/onboarding post-submit transitions to use `window.location.assign(...)` instead of `router.push(...)` followed immediately by `router.refresh()`, preventing navigation cancellation during Next.js route loading.
  - Configured Playwright `webServer` (`npm run build && npm run start`) in `playwright.config.ts` and expanded `src/tests/e2e/onboarding.spec.ts` to assert duplicate email rejection, reload persistence of Left-Handed mode, and zero horizontal overflow across Phone, iPad Portrait, iPad Landscape, and Laptop.
- **Files Created / Modified**:
  - `.eslintrc.json` — Added Next.js core-web-vitals & TypeScript ESLint config.
  - `prisma/migrations/20261129185536_init/migration.sql` — Initial Supabase PostgreSQL schema migration.
  - `src/components/OnboardingClient.tsx` & `src/app/onboarding/page.tsx` — Extracted client wizard and added server auth/onboarding guard.
  - `src/components/AppShell.tsx`, `src/components/SettingsClient.tsx`, `src/app/signup/page.tsx`, `src/app/login/page.tsx` — Fixed `44×44 px` touch targets, mobile logout, `data-testid="auth-error"`, and full-navigation auth redirects.
  - `src/lib/auth.ts`, `src/app/api/auth/{signup,login,change-password}/route.ts`, `src/app/api/me/{settings,profile/[instrument]}/route.ts` — Added `getSessionAccount()`, HTTPS cookie check, timing parity, and JSON error handling.
  - `playwright.config.ts`, `src/tests/e2e/onboarding.spec.ts` — Added production `webServer`, timeouts, duplicate rejection, and reload assertions.
- **Tests & Verification Run**:
  - `npx prisma migrate dev --name init`: Passed (`20261129185536_init` applied).
  - `npm run db:seed`: Passed (`Seeded 7 lessons and 2 starter songs.`).
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`1` file, `5/5` tests in `src/tests/unit/auth.test.ts`).
  - `npm run test:e2e`: Passed (`5/5` tests in `src/tests/e2e/onboarding.spec.ts` across Phone `390×844`, iPad Portrait `820×1180`, iPad Landscape `1180×820`, and Laptop `1440×900`).
- **Known Gaps / Next Iteration Handoff**:
  - Phase 1 gate is 100% green. Ready to implement **Phase 2: Web Audio Core (Tuner & Precision Metronome)**.

## Iteration 03 — 2026-11-30 00:58
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 2 — Web Audio Core: Guitar & Ukulele Tuner (F1) & Precision Metronome + Drum Grooves (F6) (`PRD.md` v1.4 Sections 5.1, 5.6, 8.1, 8.2, 9)
- **What Was Added / Changed**:
  - Installed `pitchy@4.1.0` (MIT), `smplr@1.2.1` (MIT), and dev dependency `web-audio-engine@0.13.4` (MIT).
  - Implemented pure TypeScript DSP engine (`src/core/dsp/`): `computeRms`, `RMS >= 0.015` gate, `65–1200 Hz` bounds, frequency-dependent sliding clarity gate (`0.90 / 0.86 / 0.80 / 0.72`), 5-frame `MedianFilter`, `400 ms` decay hold, `600 ms` `±5 cents` string lock tracker, peg guidance, and High-G/Low-G ukulele octave safety warning.
  - Implemented `AudioWorkletProcessor` (`src/worklets/pitch-processor.ts` bundled via `scripts/build-worklet.mjs` into `public/worklets/pitch-processor.js`) using a 4096-sample circular ring buffer, 512-sample hop, and `pitchy` MPM detector, routed behind a 60 Hz high-pass `BiquadFilterNode` with zero mic-to-speaker passthrough.
  - Built `src/audio/context.ts` and `src/audio/sound-engine.ts` (`smplr` `Soundfont` with `CacheStorage` caching + zero-network Karplus-Strong plucked-string synth fallback + lock chime).
  - Implemented Chris Wilson Two-Clock Precision Metronome & Backing Drum Grooves (`src/core/metronome/{grooves,scheduler}.ts`, `public/workers/metronome-worker.js`, `src/audio/metronome-engine.ts`, `src/store/useMetronomeStore.ts`, `src/components/MetronomeWidget.tsx`) supporting `40–220 BPM`, Tap Tempo, `4/4`, `3/4`, `6/8`, `2/4`, subdivisions (`1/4`, `1/8`, `Triplet`, `1/16`), and 5 grooves (`Click Only`, `Basic Rock`, `Acoustic Folk`, `Blues Shuffle`, `Island / Ukulele Groove`) docked globally in `AppShell`.
  - Built responsive `/tuner` page (`src/app/tuner/page.tsx`, `src/components/TunerClient.tsx`, `src/components/HeadstockSvg.tsx`, `src/components/TunerMeter.tsx`) supporting Auto-Detect, Manual/Ear-Training, and Chromatic modes, all 7 presets, guest access, denied-mic recovery fallback, and Guitar (6-peg) vs Ukulele (4-peg) headstock SVGs; added `"Try Free Tuner"` CTA on `/`.
  - Parallelized onboarding settings/profile PATCH calls in `src/components/OnboardingClient.tsx` and set Playwright `workers: 1` with `45s` expect timeout in `playwright.config.ts` for reliable remote Supabase E2E runs.
  - Added Vitest DSP/Metronome unit suites (`src/tests/unit/tuner-dsp.test.ts`, `src/tests/unit/metronome.test.ts`) and deterministic fake-mic `.wav` Playwright E2E suite (`src/tests/e2e/tuner.spec.ts`).
- **Files Created / Modified**:
  - `src/core/dsp/{constants,pitch,tuner-logic,index}.ts` — Pure TS pitch detection, sliding clarity gate, median filter, and High-G/Low-G safety logic.
  - `src/core/metronome/{grooves,scheduler,index}.ts` — Pure TS lookahead step schedule math, Tap Tempo, and synthesized drum/click generators.
  - `src/worklets/pitch-processor.ts`, `public/worklets/pitch-processor.js`, `scripts/build-worklet.mjs` — Bundled `AudioWorkletProcessor` with 4096-sample ring buffer.
  - `public/workers/metronome-worker.js`, `src/audio/{context,sound-engine,metronome-engine}.ts` — Web Worker ticker, `smplr` + Karplus-Strong playback, and `rAF` visual cue scheduler.
  - `src/store/useMetronomeStore.ts`, `src/components/{MetronomeWidget,HeadstockSvg,TunerMeter,TunerClient}.tsx`, `src/app/tuner/page.tsx`, `src/components/AppShell.tsx`, `src/app/page.tsx` — Tuner page, SVG headstocks, accessible meter, and global Metronome dock.
  - `src/tests/unit/{tuner-dsp,metronome}.test.ts`, `src/tests/e2e/tuner.spec.ts`, `src/types/web-audio-engine.d.ts`, `package.json`, `.gitignore`, `playwright.config.ts`, `src/components/OnboardingClient.tsx`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`3` files, `15/15` tests — all 7 tuning presets at `0/-25/+25c` within `±1.5c`, `1.5x` 2nd-harmonic lock, High-G/Low-G warnings, silence/white-noise `null`, and `OfflineAudioContext` 8-beat rendering at `60/120/180 BPM` within `±1.5 ms`).
  - `npm run test:e2e`: Passed (`9/9` tests across `onboarding.spec.ts` and `tuner.spec.ts` — fake-mic `E2` `82.41 Hz`, `G4` `392.00 Hz`, `G3` `196.00 Hz` Low-G octave warning, denied-mic fallback, Metronome dock, zero console errors, zero overflow across `390×844`, `820×1180`, `1180×820`, `1440×900`).
- **Known Gaps / Next Iteration Handoff**:
  - Phase 2 gate is 100% green. Ready to implement **Phase 3: Chord/Scale Library & Daily Practice Engine**.

## Iteration 04 — 2026-11-30 01:15
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 3 — Interactive Chord & Scale Library (F4) & Daily Practice Engine (F3) (`PRD.md` v1.4 Sections 5.3, 5.4, 6.2, 8.1, 8.2, 9)
- **What Was Added / Changed**:
  - Installed strictly MIT Phase 3 packages: `svguitar@2.11.0`, `@tombatossals/chords-db@0.5.1`, `tonal@6.18.0`, and `vexflow@5.11.0`.
  - Built pure TypeScript chord & scale engines: `src/core/chords/catalog.ts` (Guitar + Ukulele High-G/Low-G/Baritone voicings, Power Chords, `svguitar` mapping, strict tuning-aware frequency computation) and `src/core/scales/fretboard.ts` (15-fret scale matrix via `tonal`, Note Names / Scale Degrees / CAGED zones, Virtual Capo transposition).
  - Built pure TypeScript Daily Practice Routine & Streak engine (`src/core/practice/routine.ts`) prioritizing weakest `SkillMastery` transitions and managing Rest Day Shield accrual/consumption.
  - Added REST endpoints: `/api/chords/known` (`GET`/`POST`), `/api/chords/known/[chordName]` (`DELETE`), `/api/drills/records` (`GET`/`POST`), `/api/practice/daily` (`GET`), and `/api/practice/sessions` (`POST`).
  - Built `ChordDiagram` (`svguitar` with global Left-Handed mirroring), `/chords` (`ChordsClient.tsx`), memoized `FullNeckFretboard` + `/fretboard` (`FretboardClient.tsx`), `/practice` (`PracticeClient.tsx` with Daily Routine Runner, One-Minute Changes with Spacebar & sparkline, Chord Perfect string isolator + mic check, and Scale Runner synced to MetronomeEngine), and upgraded `/dashboard` with Today's Practice & Skill Mastery panels.
  - Added `hydrated` state flag to `useAppStore.ts` so instrument-specific client components initialize deterministically from DB-rendered `initialInstrument` before syncing top-bar switches.
  - Added Vitest unit tests (`src/tests/unit/chords-scales.test.ts`, `src/tests/unit/practice.test.ts`) and Playwright E2E tests (`src/tests/e2e/practice.spec.ts` + left-handed `/chords` assertions in `onboarding.spec.ts`).
- **Files Created / Modified**:
  - `src/core/chords/catalog.ts`, `src/core/scales/fretboard.ts`, `src/core/practice/routine.ts`, `src/core/tunings/presets.ts` — Pure TS chord, scale, and daily practice engines.
  - `src/audio/sound-engine.ts` — Added `playChordFrequencies()` for staggered strum (`35ms`) and arpeggio (`350ms`) playback.
  - `src/app/api/chords/known/route.ts`, `src/app/api/chords/known/[chordName]/route.ts`, `src/app/api/drills/records/route.ts`, `src/app/api/practice/{daily,sessions}/route.ts`.
  - `src/components/{ChordDiagram,ChordsClient,FullNeckFretboard,FretboardClient,PracticeClient,AppShell,TunerClient}.tsx`, `src/app/{chords,fretboard,practice,dashboard}/page.tsx`, `src/store/useAppStore.ts`.
  - `src/tests/unit/{chords-scales,practice}.test.ts`, `src/tests/e2e/{practice,onboarding}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`5` files, `22/22` tests).
  - `npm run test:e2e`: Passed (`11/11` tests across `onboarding.spec.ts`, `tuner.spec.ts`, `practice.spec.ts`, including left-handed 4-string `svguitar` persistence, 20-switch OMC Spacebar persistence to Dashboard, High-G vs Low-G audio specs, and zero horizontal overflow across all 4 viewports).
- **Known Gaps / Next Iteration Handoff**:
  - Phase 3 gate is 100% green. Ready to implement **Phase 4: 3-Tier Curriculum & Interactive ChordPro Song Player**.

## Iteration 05 — 2026-11-30 01:28
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 4 — 3-Tier Curriculum (F2) & Interactive ChordPro Song Player (F5) (`PRD.md` v1.4 Sections 5.2, 5.5, 6.2, 8.1, 8.2, 9)
- **What Was Added / Changed**:
  - Implemented pure TypeScript custom MIT ChordPro parser, transposer, and playable-song filter (`src/core/chordpro/{parser,transpose,filter,index}.ts`) with zero GPL/AGPL dependencies.
  - Expanded `prisma/seed.ts` to seed 21 structured Guitar & Ukulele lessons across Beginner, Intermediate, and Advanced tiers (with TAB snippets, troubleshooting tips, and paired drills) plus 18 ChordPro practice songs (3 per tier × 2 instruments, tagged High-G / Low-G / Baritone).
  - Implemented REST endpoints: `/api/curriculum`, `/api/lessons/[lessonId]/complete`, `/api/songs`, `/api/songs/custom`, and `/api/songs/[songId]/progress`.
  - Built `/learn` (`LearnClient.tsx`), `/learn/[instrument]/[lessonId]` (`LessonPlayerClient.tsx` with interactive `ChordDiagram`s, lazy-loaded `vexflow` TAB renderer `VexTabSnippet.tsx`, troubleshooting accordion, paired drill links, and chord-unlocking completion), `/songs` (`SongsClient.tsx` with "Playable With My Known Chords", "1 Chord Away", Ukulele tuning tags, and Custom ChordPro Importer), and `/songs/[songId]` (`SongPlayerClient.tsx` with No-Mic Play-Along & Practice modes, 25%–125% tempo slow-downer, A-B section looper with automatic 1-bar count-in, strumming visualizer with Ukulele `Chuck` icons, `-6..+6` real-time transpose, iPad Music Stand split view, and `Space`/`[`/`]`/`L` shortcuts).
  - Updated `/dashboard` lesson cards to link directly into the Lesson Player.
  - Added Vitest unit tests (`src/tests/unit/chordpro.test.ts`, `src/tests/unit/curriculum.test.ts`) and Playwright E2E tests (`src/tests/e2e/songs.spec.ts`).
- **Files Created / Modified**:
  - `src/core/chordpro/{parser,transpose,filter,index}.ts` — MIT ChordPro parser, enharmonic transposer, and playable-song filter.
  - `prisma/seed.ts` — Seeded 21 lessons and 18 ChordPro songs to Supabase PostgreSQL.
  - `src/app/api/curriculum/route.ts`, `src/app/api/lessons/[lessonId]/complete/route.ts`, `src/app/api/songs/{route,custom/route,[songId]/progress/route}.ts`.
  - `src/components/{VexTabSnippet,LearnClient,LessonPlayerClient,SongsClient,SongPlayerClient}.tsx`, `src/app/learn/{page,[instrument]/[lessonId]/page}.tsx`, `src/app/songs/{page,[songId]/page}.tsx`, `src/app/dashboard/page.tsx`.
  - `src/tests/unit/{chordpro,curriculum}.test.ts`, `src/tests/e2e/songs.spec.ts`.
- **Tests & Verification Run**:
  - `npm run db:seed`: Passed (`Seeded 21 lessons and 18 practice songs.`).
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`7` files, `27/27` tests).
  - `npm run test:e2e`: Passed (`12/12` tests across `onboarding.spec.ts`, `tuner.spec.ts`, `practice.spec.ts`, and `songs.spec.ts`, verifying VexFlow TAB rendering, lesson completion unlocking `C, Am, F, G7`, Playable & 1-Chord-Away filters, custom ChordPro import, +2 transpose, 75% tempo, and A-B loop Bars 1–4 wrapping cleanly back to Bar 1).
- **Known Gaps / Next Iteration Handoff**:
  - Phase 4 gate is 100% green. Ready to implement **Phase 5: Diagnostic Placement, Ear Training & Multi-Device Polish**.

## Iteration 06 — 2026-11-30 01:51
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 5 — Diagnostic Placement, Ear Training (F7), Bluetooth Calibration & Multi-Device Polish (`PRD.md` v1.4 Sections 4.2.3, 4.3, 5.1.1.4, 5.7, 8.2.5, 9)
- **What Was Added / Changed**:
  - Implemented 2-Minute Diagnostic Placement Quiz (`src/core/curriculum/diagnostic.ts`) embedded inside Step 3 of `src/components/OnboardingClient.tsx` with instrument-specific questions and interactive chord-recognition audio playback.
  - Implemented Ear Training Micro-Drills (`src/core/ear-training/drills.ts`, `/api/ear-training/scores`, `src/components/EarTrainingClient.tsx`, `src/app/ear-training/page.tsx`) covering Chord Quality Quiz (`Major`, `Minor`, `Dominant 7th`, `Major 7th`), Interval Recognition (Beginner 4-interval subset vs Intermediate/Advanced up to all 13 intervals), and Tune-By-Ear Challenge (`±15..40 cents`).
  - Added Bluetooth & Audio Latency Calibration helper (`AudioContext` output/base latency inspection, high-latency warning banner, and interactive Sync Beep tap calibrator) in `src/components/SettingsClient.tsx`.
  - Added dismissible Ukulele `"Quick Tune (30s)"` pre-session tuning nudge in `src/components/PracticeClient.tsx`.
  - Enriched `src/app/dashboard/page.tsx` and `src/components/AppShell.tsx` with Ear Training navigation, completed lessons count, playable songs count, and Ear Training accuracy telemetry.
  - Added SVG PWA icon (`public/icon.svg`) referenced by `public/manifest.json` and ensured `44×44 px` minimum touch targets across sidebar logo, header chrome, and action links.
  - Updated `.env` Supabase connection strings with `connect_timeout=15&pool_timeout=15` to eliminate cold 5-second connect timeouts across remote regions.
  - Added Phase 5 unit tests (`src/tests/unit/phase5.test.ts`) and full multi-device responsive E2E audit (`src/tests/e2e/responsive.spec.ts`) covering all 9 app routes across Phone (`390×844`), iPad Portrait (`820×1180`), iPad Landscape (`1180×820`), and Laptop (`1440×900`).
- **Files Created / Modified**:
  - `src/core/curriculum/diagnostic.ts`, `src/core/ear-training/drills.ts` — Pure TS diagnostic placement scorer and ear-training generators.
  - `src/app/api/ear-training/scores/route.ts`, `src/app/ear-training/page.tsx`, `src/components/EarTrainingClient.tsx`.
  - `src/components/{OnboardingClient,SettingsClient,PracticeClient,AppShell,SongPlayerClient}.tsx`, `src/app/dashboard/page.tsx`.
  - `public/icon.svg`, `public/manifest.json`, `.env`.
  - `src/tests/unit/phase5.test.ts`, `src/tests/e2e/responsive.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`8` files, `30/30` tests).
  - `npm run test:e2e`: Passed (`13/13` tests across `onboarding.spec.ts`, `tuner.spec.ts`, `practice.spec.ts`, `songs.spec.ts`, and `responsive.spec.ts` with zero console/page errors, zero horizontal overflow, and `≥44×44 px` touch targets across Phone, iPad Portrait, iPad Landscape, and Laptop).
- **Known Gaps / Next Iteration Handoff**:
  - All 5 PRD Phases (1–5) are implemented, seeded, and verified green. Ready for production Vercel deployment (`NEXT_PUBLIC_APP_URL`, Supabase Storage bucket uploads if hosting custom MP3/video assets).

## Iteration 07 — 2026-11-30 02:53
- **Agent / Author**: Gemini Hydrogen
- **Review Reference**: `review.md` P0–P2 Security, Audio Engine, Song Player, Navigation, and State Sync Fixes
- **What Was Added / Changed**:
  - **P0 (#1) Cross-User IDOR Fix**: Updated `POST /api/songs/[songId]/progress` (`src/app/api/songs/[songId]/progress/route.ts`) to reject private songs not owned by the authenticated user (`!song.isPublic && song.createdByUserId !== user.id`) with HTTP `404`.
  - **P1 (#2 & #3) Audio Non-Collision & Song Player State Machine**: Added pure-TS `src/core/chordpro/playback.ts` (`createSongPlaybackState`, `advanceSongPlaybackTick`, `resumeSongPlaybackFromPracticePause`, `getNextBarNumber`), isolated `SongPlayerClient` and `PracticeClient` Scale Runner onto dedicated `MetronomeEngine` instances (`destroy()` on unmount) that pause `useMetronomeStore` on start, implemented symmetric 1-bar count-ins across initial playback and A-B loop wraps, activated Practice Mode bar-boundary pauses (`waitingForBarAdvance` with `"Continue Bar (Space)"` button and `Space` resume), and fixed `Up Next` chord preview to wrap back to `loopStartBar` at `clampedLoopEnd`.
  - **P1 (#4) Soundfont Loading & `AudioContext` Lifecycle**: Updated `src/audio/sound-engine.ts` to re-initialize cached samplers when the `AudioContext` instance changes or closes, route `Soundfont` URLs strictly through `getPublicMediaUrl("audio-samples", ...)` without `gleitz` CDN fallback or mismatched `instrument` warnings, and gate remote sample fetches via `shouldLoadRemoteSoundfonts()` (`NEXT_PUBLIC_AUDIO_SAMPLES_ENABLED="true"`) so missing Supabase Storage assets fall back cleanly to Karplus-Strong synthesis with zero HTTP 400 console errors.
  - **P1 (#5) Tuner Preset Preservation & Mic Abort Guard**: Updated `src/app/tuner/page.tsx` and `src/components/TunerClient.tsx` to preserve saved per-instrument tunings (`initialTuningsByInstrument` + `savedTuningsRef`) across both sidebar/header and local instrument switches, and guarded `startMicrophone()` / `stopMicrophone()` with `micRequestSeqRef` + `isMountedRef` so aborted or unmounted mic startups immediately stop acquired `MediaStreamTrack`s and close `AudioContext`.
  - **P2 (#7) Auth Proxy & Rate-Limit Cleanup**: Added `isHttpsRequest()` parsing comma-separated `x-forwarded-proto` headers and `pruneExpiredLoginAttempts()` + bounded cleanup inside `src/lib/auth.ts`.
  - **P2 (#8) Mobile & iPad Navigation**: Added a `44×44 px` `"More"` navigation menu (`mobile-more-nav-btn` / `mobile-more-nav-menu`) inside `src/components/AppShell.tsx` exposing `/practice`, `/fretboard`, `/ear-training`, and `/settings` on viewports below `xl`.
  - **P2 (#9) Ear Training Instrument Sync**: Updated `src/app/ear-training/page.tsx` and `src/components/EarTrainingClient.tsx` to pass per-instrument tunings, levels, and instrument-filtered scores, derive `activePreset` for the current instrument, and regenerate active drill questions when switching Guitar ↔ Ukulele.
  - **P2 (#10) Visual Latency Offset Sync**: Hydrated `audioLatencyOffsetMs` into `useAppStore` (`src/store/useAppStore.ts`, `AppShell.tsx`, `SettingsClient.tsx`, `useMetronomeStore.ts`, and authenticated AppShell pages) and wired `visualOffsetMs` (`clampVisualOffsetMs`, `shouldFireVisualBeat`) into `MetronomeEngine.startVisualLoop()`.
  - **Lesson Completion Query Optimization**: Replaced sequential chord upserts in `src/app/api/lessons/[lessonId]/complete/route.ts` with `knownChord.createMany({ skipDuplicates: true })` and `Promise.all(...)` to eliminate slow Supabase PgBouncer stalls.
- **Files Created / Modified**:
  - `src/core/chordpro/playback.ts` (new), `src/tests/unit/review-fixes.test.ts` (new).
  - `src/app/api/songs/[songId]/progress/route.ts`, `src/app/api/lessons/[lessonId]/complete/route.ts`.
  - `src/audio/{metronome-engine,sound-engine}.ts`, `src/lib/auth.ts`, `src/store/{useAppStore,useMetronomeStore}.ts`.
  - `src/components/{AppShell,EarTrainingClient,PracticeClient,SettingsClient,SongPlayerClient,TunerClient}.tsx`.
  - `src/app/{chords,dashboard,ear-training,fretboard,learn,learn/[instrument]/[lessonId],practice,settings,songs,songs/[songId],tuner}/page.tsx`.
  - `src/tests/e2e/{responsive,songs,tuner}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`9` test files, `39/39` tests including 9 new regression tests in `src/tests/unit/review-fixes.test.ts`).
  - `npm run test:e2e`: Passed (`15/15` Playwright E2E tests across `onboarding.spec.ts`, `practice.spec.ts`, `responsive.spec.ts`, `songs.spec.ts`, and `tuner.spec.ts` covering private song 404 IDOR rejection, Practice Mode bar pauses, A-B loop `Up Next` wrapping, dock non-collision, Low-G tuning persistence, mid-startup mic cancellation, Ear Training instrument switch, and Mobile/iPad `"More"` navigation with zero console/page errors and zero overflow).
- **Known Gaps / Next Iteration Handoff**:
  - All P0–P2 items from `review.md` are resolved and regression-tested. When custom `.js` Soundfont bundles are uploaded to Supabase Storage `audio-samples`, set `NEXT_PUBLIC_AUDIO_SAMPLES_ENABLED="true"` to activate remote Soundfont sample playback over the Karplus-Strong synthesizer.


## Iteration 08 — 2026-11-30 11:48
- **Agent / Author**: Gemini Hydrogen
- **Review Reference**: `review.md` Round 2 (`P1 #1–#4`, `P2 #5–#11`, `P3 #12`) — Practice Engine, Fretboard Ergonomics, Song Player, Canonical Chords, Guest Navigation & Tuner Alignment
- **What Was Added / Changed**:
  - **P1 (#1) Drift-Free OMC Timer**: Replaced interval dependency on `omcCount` in `src/components/PracticeClient.tsx` with `omcCountRef`, `omcEndTimeMsRef`, and pure TS `computeRemainingTimerSeconds()` (`src/core/practice/routine.ts`) polling every `250 ms` so chord switches faster than 1/sec never freeze the 60s countdown.
  - **P1 (#2) Chord Perfect Mic Lifecycle**: Updated `toggleChordPerfectMic()` and `stopCpMic()` in `src/components/PracticeClient.tsx` to read live `cpSoundSpecsRef.current[cpStringIdxRef.current]`, call `await ctx.resume()`, and guard async startup with `cpMicSeqRef` + `isMountedRef` cancellation.
  - **P1 (#3) Practice Engine Tuning Sync**: Passed `initialTuningsByInstrument` from `src/app/practice/page.tsx` into `PracticeClient.tsx` so switching Guitar ↔ Ukulele preserves each instrument's active tuning preset instead of applying stale SSR `initialTuningId`.
  - **P1 (#4) Perfect Fast Metronome & Routine Block Launchers**: Wired `"Perfect Fast"` mode in `PracticeClient.tsx` to a dedicated `MetronomeEngine` (`pfEngineRef`) with adjustable `40–160 BPM` control advancing `omcActiveChordIdx` on every bar downbeat, and added contextual `routine-block-launchers` buttons/links inside active Routine Runner blocks (`TUNER_WARMUP`, `OMC`, `RHYTHM_TECHNIQUE`, `SONG`).
  - **P2 (#5, #6, #9) Sticky Fretboard Labels, Touch Targets & Bottom Padding**: Rebuilt `src/components/FullNeckFretboard.tsx` with a `sticky left-0 z-10` string-label column outside the scrollable `<svg>`, increased `rowHeight` to `44` and `colWidth` to `64` with full `64×44 px` transparent hit `<rect>` targets inside every clickable fret cell, and increased `bottomPad` to `42` so bottom string dots cleanly clear fret numbers.
  - **P2 (#7) Song Player Auto-Scroll & Chord Preview**: Added `barButtonRefs` `scrollIntoView({ behavior: "smooth", block: "nearest" })` tracking during playback and a `44×44 px` `"Hear Chord"` button (`song-hear-chord-btn`) calling `playChordFrequencies()` inside `src/components/SongPlayerClient.tsx`.
  - **P2 (#8) Private Custom Songs in Daily Routine**: Updated `src/app/api/practice/daily/route.ts`, `src/app/practice/page.tsx`, `src/app/dashboard/page.tsx`, and `generateDailyRoutine()` (`src/core/practice/routine.ts`) to query and prioritize user-created private songs (`OR: [{ isPublic: true }, { createdByUserId: user.id }]`).
  - **P2 (#10) Canonical Guitar Beginner Chords**: Added `prioritizeCanonicalPosition()` in `src/core/chords/catalog.ts` (`Cmaj7` → `X 3 2 0 0 0`, `Cm` → `X 3 5 5 4 3`, `Bm` → `X 2 4 4 3 2`, `G` → `3 2 0 0 0 3`, `C` → `X 3 2 0 1 0`, etc.).
  - **P2 (#11) Unified Guest Header & Bidirectional Instrument Sync**: Created shared `src/components/GuestHeader.tsx` (`FirstFret | Tuner | Chords | Log in | Start Free`) across `/`, `/tuner`, `/chords`, and `/fretboard`, added `"Explore Chords"` on `/`, and preserved guest instrument/tuning across `/chords` ↔ `/fretboard` via query params + Zustand store (`useAppStore`).
  - **P3 (#12) Tuner Card Alignment & Copy**: Aligned `TunerMeter` (`h-full`) and `HeadstockSvg` (`flex-1`) bottom edges inside `TunerClient.tsx` (`flex flex-col h-full`) and updated idle meter prompt copy to `"Tap Start Microphone or click any string peg"`.
- **Files Created / Modified**:
  - `src/components/GuestHeader.tsx` (new).
  - `src/core/chords/catalog.ts`, `src/core/practice/routine.ts`.
  - `src/app/{page,tuner/page,chords/page,fretboard/page,practice/page,dashboard/page}.tsx`, `src/app/api/practice/daily/route.ts`.
  - `src/components/{PracticeClient,FullNeckFretboard,SongPlayerClient,ChordsClient,FretboardClient,TunerClient,TunerMeter,HeadstockSvg}.tsx`.
  - `src/tests/unit/review-fixes.test.ts`, `src/tests/e2e/{practice,songs,responsive}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck` (`tsc --noEmit`): Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`9` files, `42/42` tests including new Round 2 unit regressions).
  - `npm run build`: Passed (`Next.js 15.5.29`, 30 routes compiled).
  - `npm run test:e2e`: Passed (`15/15` Playwright E2E tests — including rapid Spacebar OMC countdown, Routine Runner launcher, Perfect Fast BPM bar, guest `/chords` → `/fretboard` Low-G Ukulele sync, `>=44×44 px` fretboard cell hit rects, sticky labels, bottom-string fret-number clearance, Song Player `"Hear Chord"` audio button, and private song Daily Routine recommendation).
- **Known Gaps / Next Iteration Handoff**:
  - Round 2 code review is 100% resolved and verified green. Ready to begin **Step 2 / PRD v2.0 Section 11 (Phases 6–8, Features F8–F19)**.


## Iteration 08 — 2026-11-30 11:48
- **Agent / Author**: Gemini Hydrogen
- **Review Reference**: `review.md` Round 2 (`P1 #1–#4`, `P2 #5–#11`, `P3 #12`) — Practice Engine, Fretboard Ergonomics, Song Player, Canonical Chords, Guest Navigation & Tuner Alignment
- **What Was Added / Changed**:
  - **P1 (#1) Drift-Free OMC Timer**: Replaced interval dependency on `omcCount` in `src/components/PracticeClient.tsx` with `omcCountRef`, `omcEndTimeMsRef`, and pure TS `computeRemainingTimerSeconds()` (`src/core/practice/routine.ts`) polling every `250 ms` so chord switches faster than 1/sec never freeze the 60s countdown.
  - **P1 (#2) Chord Perfect Mic Lifecycle**: Updated `toggleChordPerfectMic()` and `stopCpMic()` in `src/components/PracticeClient.tsx` to read live `cpSoundSpecsRef.current[cpStringIdxRef.current]`, call `await ctx.resume()`, and guard async startup with `cpMicSeqRef` + `isMountedRef` cancellation.
  - **P1 (#3) Practice Engine Tuning Sync**: Passed `initialTuningsByInstrument` from `src/app/practice/page.tsx` into `PracticeClient.tsx` so switching Guitar ↔ Ukulele preserves each instrument's active tuning preset instead of applying stale SSR `initialTuningId`.
  - **P1 (#4) Perfect Fast Metronome & Routine Block Launchers**: Wired `"Perfect Fast"` mode in `PracticeClient.tsx` to a dedicated `MetronomeEngine` (`pfEngineRef`) with adjustable `40–160 BPM` control advancing `omcActiveChordIdx` on every bar downbeat, and added contextual `routine-block-launchers` buttons/links inside active Routine Runner blocks (`TUNER_WARMUP`, `OMC`, `RHYTHM_TECHNIQUE`, `SONG`).
  - **P2 (#5, #6, #9) Sticky Fretboard Labels, Touch Targets & Bottom Padding**: Rebuilt `src/components/FullNeckFretboard.tsx` with a `sticky left-0 z-10` string-label column outside the scrollable `<svg>`, increased `rowHeight` to `44` and `colWidth` to `64` with full `64×44 px` transparent hit `<rect>` targets inside every clickable fret cell, and increased `bottomPad` to `42` so bottom string dots cleanly clear fret numbers.
  - **P2 (#7) Song Player Auto-Scroll & Chord Preview**: Added `barButtonRefs` `scrollIntoView({ behavior: "smooth", block: "nearest" })` tracking during playback and a `44×44 px` `"Hear Chord"` button (`song-hear-chord-btn`) calling `playChordFrequencies()` inside `src/components/SongPlayerClient.tsx`.
  - **P2 (#8) Private Custom Songs in Daily Routine**: Updated `src/app/api/practice/daily/route.ts`, `src/app/practice/page.tsx`, `src/app/dashboard/page.tsx`, and `generateDailyRoutine()` (`src/core/practice/routine.ts`) to query and prioritize user-created private songs (`OR: [{ isPublic: true }, { createdByUserId: user.id }]`).
  - **P2 (#10) Canonical Guitar Beginner Chords**: Added `prioritizeCanonicalPosition()` in `src/core/chords/catalog.ts` (`Cmaj7` → `X 3 2 0 0 0`, `Cm` → `X 3 5 5 4 3`, `Bm` → `X 2 4 4 3 2`, `G` → `3 2 0 0 0 3`, `C` → `X 3 2 0 1 0`, etc.).
  - **P2 (#11) Unified Guest Header & Bidirectional Instrument Sync**: Created shared `src/components/GuestHeader.tsx` (`FirstFret | Tuner | Chords | Log in | Start Free`) across `/`, `/tuner`, `/chords`, and `/fretboard`, added `"Explore Chords"` on `/`, and preserved guest instrument/tuning across `/chords` ↔ `/fretboard` via query params + Zustand store (`useAppStore`).
  - **P3 (#12) Tuner Card Alignment & Copy**: Aligned `TunerMeter` (`h-full`) and `HeadstockSvg` (`flex-1`) bottom edges inside `TunerClient.tsx` (`flex flex-col h-full`) and updated idle meter prompt copy to `"Tap Start Microphone or click any string peg"`.
- **Files Created / Modified**:
  - `src/components/GuestHeader.tsx` (new).
  - `src/core/chords/catalog.ts`, `src/core/practice/routine.ts`.
  - `src/app/{page,tuner/page,chords/page,fretboard/page,practice/page,dashboard/page}.tsx`, `src/app/api/practice/daily/route.ts`.
  - `src/components/{PracticeClient,FullNeckFretboard,SongPlayerClient,ChordsClient,FretboardClient,TunerClient,TunerMeter,HeadstockSvg}.tsx`.
  - `src/tests/unit/review-fixes.test.ts`, `src/tests/e2e/{practice,songs,responsive}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck` (`tsc --noEmit`): Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`9` files, `42/42` tests including new Round 2 unit regressions).
  - `npm run build`: Passed (`Next.js 15.5.29`, 30 routes compiled).
  - `npm run test:e2e`: Passed (`15/15` Playwright E2E tests — including rapid Spacebar OMC countdown, Routine Runner launcher, Perfect Fast BPM bar, guest `/chords` → `/fretboard` Low-G Ukulele sync, `>=44×44 px` fretboard cell hit rects, sticky labels, bottom-string fret-number clearance, Song Player `"Hear Chord"` audio button, and private song Daily Routine recommendation).
- **Known Gaps / Next Iteration Handoff**:
  - Round 2 code review is 100% resolved and verified green. Ready to begin **Step 2 / PRD v2.0 Section 11 (Phases 6–8, Features F8–F19)**.


## Iteration 09 — 2026-11-30 11:48
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 6 — Beginner Retention Quick Wins (`F8–F11`, `PRD.md` v2.0 Sections 11.1, 11.4, 11.5)
- **What Was Added / Changed**:
  - **V2 Prisma Schema Migration (`20261130055036_v2_features`)**: Updated `prisma/schema.prisma` per Section 11.4 adding `UserSettings.zenMode` and `UserSettings.week1GuideDismissed` plus `JournalEntry`, `SrsCard`, and `JamTrackPreset` models, applied cleanly to Supabase PostgreSQL.
  - **F8 — Easy / Standard / Full Chord Simplification**: Created pure TS `src/core/chordpro/simplify.ts` (`simplifyChordSymbol`, `simplifyChordProDocument`, `getEffectiveChordsForSimplification`) with reversible Guitar (`F → Fmaj7`, `Bm → Bm7`, `Cmaj7 → C`, `Cadd9 → C`, `Dsus4 → D`, `Asus2 → A`) and Ukulele (`Bb → Gm7`, `Bm → Bm7`, `E → E7`) mappings, wired the `Easy | Standard | Full` toggle and substitution pills into `SongPlayerClient.tsx`, and added `"Include Easy-Mode Playable Songs"` filtering in `SongsClient.tsx`, `src/core/chordpro/filter.ts`, and `GET /api/songs`.
  - **F9 — Chord-Transition Anchor-Finger Visualizer**: Built pure TS `src/core/chords/transitions.ts` (`analyzeChordTransition`) detecting anchor fingers (Guitar `G ↔ D` Ring on B3, `C ↔ Am` Index on B1, Ukulele `F ↔ G7` Index on E1, `Am ↔ F` Middle on G2), guide fingers, and finger placement order; created `src/components/ChordTransitionCard.tsx` and embedded it inside One-Minute Changes (`PracticeClient.tsx`) and `/chords` (`ChordsClient.tsx`).
  - **F10 — "No Guitar?" Fretboard Note-Finding Sprints**: Built pure TS `src/core/scales/sprints.ts` (`generateSprintQuestions`, `isSprintCellMatch`, `findMatchingSprintCells`, `isSprintPitchMatch`) covering `NOTE_LOCATIONS`, `INTERVALS`, and `TRIAD_TONES`, added `chromatic` to `src/core/scales/fretboard.ts`, built the 60s Touch + optional `pitchy` Mic Sprint tab in `src/components/FretboardClient.tsx`, and expanded `/api/drills/records` and `computeMasteryFromDrill()` for `FRETBOARD_SPRINT` persistence.
  - **F11 — Week-1 Ergonomics & Callus Survival Card + Zen Mode**: Created `src/components/Week1SurvivalCard.tsx` rendered on `/dashboard` for Beginner profiles during Days 1–7 (`Light-Touch Pressure Test`, `Short Fretting Nails`, `Days 1–3: 10-Min Cap`, `Wired Headphones` + dismiss persistence via `week1GuideDismissed`), and wired `zenMode` across `useAppStore.ts`, `AppShell.tsx`, `SettingsClient.tsx`, `dashboard/page.tsx`, and `PracticeClient.tsx` to hide streak counters, Rest Shields, and badge celebration banners.
- **Files Created / Modified**:
  - `prisma/schema.prisma`, `prisma/migrations/20261130055036_v2_features/migration.sql` (new).
  - `src/core/chordpro/{simplify,filter,index}.ts`, `src/core/chords/{catalog,transitions}.ts`, `src/core/scales/{fretboard,sprints}.ts`, `src/core/practice/routine.ts`.
  - `src/app/api/{me/settings,drills/records,songs}/route.ts`, `src/app/{dashboard,practice,settings}/page.tsx`.
  - `src/store/useAppStore.ts`, `src/components/{AppShell,ChordTransitionCard,Week1SurvivalCard,ChordsClient,FretboardClient,PracticeClient,SettingsClient,SongPlayerClient,SongsClient}.tsx`.
  - `src/tests/unit/v2-quickwins.test.ts` (new), `src/tests/e2e/v2-phase6.spec.ts` (new).
- **Tests & Verification Run**:
  - `npx prisma migrate dev --name v2_features`: Passed (`20261130055036_v2_features` applied).
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`10` files, `48/48` tests including all 6 new tests in `src/tests/unit/v2-quickwins.test.ts`).
  - `npm run build`: Passed (`Next.js 15.5.29`, 30 routes compiled).
  - `npm run test:e2e`: Passed (`16/16` Playwright E2E tests including `v2-phase6.spec.ts` verifying Week-1 Survival card dismiss persistence, Zen Mode hiding streaks/shields, OMC & `/chords` anchor visualizer, Song Player Easy ↔ Full chord switching without mutation, and Touch Note-Finding Sprint persistence with zero console/page errors and zero overflow across `390×844`, `820×1180`, `1180×820`, and `1440×900`).
- **Known Gaps / Next Iteration Handoff**:
  - Phase 6 gate is 100% green. Ready to implement **Phase 7 — V2 Core Practice Loop (`F12–F15`)**.


## Iteration 10 — 2026-11-30 12:56
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 7 — V2 Core Practice Loop (`F12–F15`, `PRD.md` v2.0 Sections 11.2, 11.4, 11.5)
- **What Was Added / Changed**:
  - Installed strictly MIT dependencies: `fft.js@^4.0.4` and `ts-fsrs@^5.4.2` (pinned `v5.x` for Node 22 compatibility).
  - **F12 — Muted-String Rhythm & "Silent Bars" Strumming Trainer**: Built pure TS `src/core/dsp/onset.ts` (`OnsetDetector` using 512-pt Hann-windowed `fft.js` HFC + half-wave Spectral Flux, 128-sample hop, adaptive ~200 ms `mean + delta * std` peak-picking, and `85 ms` refractory gate so multi-string brushes score as 1 onset; plus `evaluateStrumOnset`, `computeLoopbackLatencyOffsetMs`, `isSilentBarIndex`, and `getPyramidSubdivisionForBar`); compiled `src/worklets/onset-processor.ts` → `public/worklets/onset-processor.js` via `scripts/build-worklet.mjs`; upgraded `MetronomeEngine` (`barConfigResolver`, `muted` silent bars, `onAudioScheduled`) and built `src/components/RhythmTrainerClient.tsx` embedded inside `/practice?tab=rhythm` with Muted Groove Lock, Silent Bars, Rhythm Pyramids, Touch Tap fallback, and 4-Click Acoustic Loopback Calibration saving to `UserSettings.audioLatencyOffsetMs` & `localStorage`.
  - **F13 — "Day 1 vs. Day 30" Audio-First Practice Journal**: Created pure TS `src/core/journal/quota.ts` (`checkJournalQuota` enforcing `20 clips / 10 MB` cap, `selectJournalRecorderMimeType` favoring Opus/WebM with Safari `audio/mp4` fallback, `getNextMilestoneSuggestion`); split server-only storage helpers into `src/lib/journal-local-storage.ts` (Supabase `createSignedUploadUrl` + HMAC-signed local fallback when `SUPABASE_SERVICE_ROLE_KEY` is unset); implemented `/api/journal/{upload-url,local-upload,route,[id],file/[id]}`; built `/journal` (`src/app/journal/page.tsx`, `src/components/PracticeJournalClient.tsx`) supporting 30s audio-first / 480p video recording, milestone tagging (`DAY_1`, `DAY_7`, `DAY_30`, `DAY_90`), Side-by-Side A/B Compare player, quota meter, and `AppShell.tsx` navigation links.
  - **F14 — Spaced-Repetition (`ts-fsrs`) Review Queue**: Built pure TS `src/core/srs/scheduler.ts` (`fsrs({ request_retention: 0.9 })`, `mapPerformanceToFsrsRating`, `scheduleNextSrsCard`, `getCardRetrievabilityPct`); implemented `GET /api/srs/due` & `POST /api/srs/review`; wired FSRS review cards into `GET /api/practice/daily`, `generateDailyRoutine()` (`src/core/practice/routine.ts`), and `PracticeClient.tsx` (`fsrs-review-queue` + automatic review logging on OMC completion).
  - **F15 — "Riff Repeater" Auto-Speed-Up**: Built pure TS hysteresis state machine `src/core/chordpro/riff-repeater.ts` (`createRiffRepeaterState`, `recordRiffLoopPass`, `computeRiffRepeaterMasteryRatio`) stepping `+5%` after 2 consecutive clean passes and `-5%` only after 2 consecutive misses (or 1 `<60%` severe pass), integrated into `SongPlayerClient.tsx` A-B Looper (`riff-repeater-panel`) and synced to `/api/srs/review`.
- **Files Created / Modified**:
  - `package.json`, `.gitignore`, `scripts/build-worklet.mjs`, `src/types/fft.js.d.ts` (new).
  - `src/core/dsp/{onset,index}.ts`, `src/worklets/onset-processor.ts`, `public/worklets/onset-processor.js` (new).
  - `src/core/journal/quota.ts` (new), `src/core/srs/scheduler.ts` (new), `src/core/chordpro/{riff-repeater,index}.ts`, `src/core/practice/routine.ts`.
  - `src/lib/{storage,journal-local-storage}.ts`, `src/app/api/journal/{upload-url,local-upload,route,[id]/route,file/[id]/route}.ts`, `src/app/api/srs/{due,review}/route.ts`, `src/app/api/practice/daily/route.ts`.
  - `src/audio/metronome-engine.ts`, `src/app/{journal,practice}/page.tsx`, `src/components/{AppShell,PracticeClient,PracticeJournalClient,RhythmTrainerClient,SongPlayerClient}.tsx`.
  - `src/tests/unit/v2-phase7.test.ts` (new), `src/tests/e2e/{v2-phase7,responsive}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`11` files, `55/55` tests including synthetic 40ms strum `±15 ms` onset accuracy, 85ms refractory gate, 20-clip / 10-MB quota, Opus/MP4 MIME fallback, `ts-fsrs` scheduling on Node 22, and Riff Repeater hysteresis).
  - `npm run build`: Passed (`Next.js 15.5.29`, 36 routes + `onset-processor.js` worklet compiled).
  - `npm run test:e2e`: Passed (`17/17` Playwright E2E tests including `v2-phase7.spec.ts` and `responsive.spec.ts` `/journal` coverage across Phone, iPad Portrait, iPad Landscape, and Laptop with zero console/page errors and zero overflow).
- **Known Gaps / Next Iteration Handoff**:
  - Phase 7 gate is 100% green. Ready to implement **Phase 8 — V2.5 Pro Moat (`F16–F19`)**.


## Iteration 11 — 2026-12-01 16:35
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Phase 8 — V2.5 Pro & Intermediate Moat (`F16–F19`, `PRD.md` v2.0 Sections 11.3, 11.4, 11.5)
- **What Was Added / Changed**:
  - Installed strictly Apache-2.0 / MIT dependencies: `@spotify/basic-pitch@^1.0.1` and `signalsmith-stretch@^1.3.2`.
  - **F16 — Interactive Jam Track Generator + Live Chord-Tone Fretboard**: Built pure TS `src/core/jam/generator.ts` (`tonal`-backed `parseJamChartText`, `generateCompingVoicing` in `C3–G4`, `generateWalkingBasslineForChord` supporting 2-feel & 4-beat `root → 3rd → 5th → chromatic approach`, `getFretboardChordToneOverlays` across Guitar & High-G/Low-G/Baritone Ukulele, plus `DEFAULT_JAM_PRESETS`); built `src/audio/jam-engine.ts` (`smplr` `Smolken`/`ElectricPiano`/`DrumMachine` gated by `shouldLoadRemoteSoundfonts()` + zero-network synthesized backing trio, per-track mixer, and `AudioContext.currentTime` / `requestAnimationFrame` clock sync without 200 ms lookahead jitter); implemented `GET/POST /api/jam/presets` and `/jam` (`src/app/jam/page.tsx`, `src/components/JamTrackClient.tsx`) + `Jam Tracks` nav entry in `AppShell.tsx`.
  - **F17 — Guided CAGED & Triads Pathways**: Seeded structured 4-week Guitar (`CAGED Fretboard Mastery`, `Triads Across the Neck`, `Blues Soloing`) & Intermediate Ukulele (`Low-G & Baritone Chord-Melody`, `4-String Triads & 12-Bar Blues`) pathway lessons and 7 `JamTrackPreset` rows in `prisma/seed.ts`; enhanced `LearnClient.tsx` with the Guided Pathways quick-launch strip and `LessonPlayerClient.tsx` with direct `pathwayLinks` to `/fretboard`, `/jam`, and `/songs`.
  - **F18 — Real-Time 4096-pt Open-Chord Chromagram Drills**: Split FFT core `src/core/dsp/chromagram-fft.ts` and `src/core/dsp/chromagram.ts` (Hann-windowed 4096-pt `fft.js`, parabolic peak refinement across `75–1200 Hz` into 12 L2-normalized pitch classes, `60–100 ms` post-onset transient skip + 4-frame averaging via `OpenChordDetectorSession`, cosine similarity vs `tonal` templates); compiled `src/worklets/chroma-processor.ts` → `public/worklets/chroma-processor.js` via `scripts/build-worklet.mjs`; built `src/components/ChordChromagramDrill.tsx` inside `/practice?tab=chord-chroma` while preserving No-Mic Play-Along as default on songs.
  - **F19 — Post-Take Solo-to-MIDI Review & Local MP3 Slow-Downer**: Copied `@spotify/basic-pitch` model assets to `public/models/basic-pitch/` via `scripts/build-worklet.mjs`; built lazy Web Worker `src/workers/basic-pitch-worker.ts` (using `@tensorflow/tfjs` CPU backend for reliable headless/cross-browser execution) + `src/audio/basic-pitch-client.ts` + fretboard overlay mapping integrated into `PracticeJournalClient.tsx` (zero initial bundle impact); built `src/audio/local-stretch-engine.ts` (`signalsmith-stretch` AudioWorklet) + `/songs/local-looper` (`LocalLooperClient.tsx` + link in `SongsClient.tsx`) for client-side pitch-preserving `25%–125%` slow-down & A-B looping.
- **Files Created / Modified**:
  - `package.json`, `scripts/build-worklet.mjs`, `prisma/seed.ts`, `src/types/signalsmith-stretch.d.ts` (new).
  - `src/core/jam/generator.ts` (new), `src/core/dsp/{chromagram-fft,chromagram,index}.ts`.
  - `src/worklets/chroma-processor.ts`, `public/worklets/chroma-processor.js`, `public/models/basic-pitch/{model.json,group1-shard1of1.bin}` (generated).
  - `src/workers/basic-pitch-worker.ts` (new), `src/audio/{jam-engine,basic-pitch-client,local-stretch-engine}.ts` (new).
  - `src/app/api/jam/presets/route.ts` (new), `src/app/{jam,practice,songs/local-looper}/page.tsx`.
  - `src/components/{JamTrackClient,LocalLooperClient,ChordChromagramDrill,PracticeJournalClient,PracticeClient,LearnClient,LessonPlayerClient,SongsClient,AppShell}.tsx`.
  - `src/tests/unit/v2-phase8.test.ts` (new), `src/tests/e2e/{v2-phase8,responsive}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run db:seed`: Passed (`Seeded 27 lessons, 18 practice songs, and 7 jam presets.`).
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`12` files, `61/61` tests including synthetic 44.1/48 kHz open-chord chromagram accuracy on `C, G, D, Am, Em`, 80 ms post-onset skip gate, `C3–G4` comping voicings, walking basslines, and chord-tone fretboard overlays).
  - `npm run build`: Passed (`Next.js 15.5.29`, `39` routes compiled + all 3 AudioWorklet bundles + BasicPitch model assets).
  - `npm run test:e2e`: Passed (`18/18` Playwright E2E tests in `16.9m`, including `v2-phase8.spec.ts` and `responsive.spec.ts` checking `/jam` and `/songs/local-looper` across Phone `390×844`, iPad Portrait `820×1180`, iPad Landscape `1180×820`, and Laptop `1440×900` with zero console/page errors, zero sub-44px touch targets, and zero horizontal overflow).
- **Known Gaps / Next Iteration Handoff**:
  - Phases 1–8 of FirstFret (`PRD.md` v2.0) are complete and 100% verified. Local git commit created; remote GitHub repository URL/credentials required to execute `git push`.


## Iteration 12 — 2026-12-01 17:14
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Round 3 Performance, Crash, Navigation & Tuner UX Review (`review.md`, Items `#1–#6`)
- **What Was Added / Changed**:
  - **P0 (#1) — Error Boundaries & Client Rendering Crash Guards**: Added Dark Mode `src/app/error.tsx` and `src/app/global-error.tsx` featuring guarded one-time `sessionStorage`-backed recovery reload on `ChunkLoadError` / dynamic import failures alongside `"Try Again"` (`reset()`) and `"Return to Dashboard"` CTAs. Wrapped `SVGuitarChord` drawing in `src/components/ChordDiagram.tsx` and lazy VexFlow SVG rendering in `src/components/VexTabSnippet.tsx` inside `try/catch` + `.catch()` with clean inline chord-fret / ASCII-TAB fallbacks. Added defensive null/array guards across `LessonPlayerClient.tsx` and `SongPlayerClient.tsx`.
  - **P1 (#2) — Eliminate Remote DB Waterfalls, Add `loading.tsx` Skeletons & Speed Up Auth**: Created `src/lib/catalog-cache.ts` wrapping static `lesson` and public `song` queries in `unstable_cache` (`revalidate: 3600`, auth checked prior to cache/DB access so static `next build` emits zero DB errors). Wrapped `getSessionAccount` and `getCurrentSessionUser` in React `cache()` and added lean `getSessionWithProfiles()` in `src/lib/auth.ts` (avoiding unused 4-table `knownChords`/`skillMasteries` joins across `/tuner`, `/learn`, `/fretboard`, `/ear-training`, `/jam`, `/learn/[instrument]/[lessonId]`). Lowered `BCRYPT_ROUNDS` from `12` to `10`, switched `signup/page.tsx` and `login/page.tsx` to `useRouter().replace()` + `refresh()`, enabled `"dev": "next dev --turbopack"` in `package.json`, switched `chords-db` JSON loading in `src/core/chords/catalog.ts` to lazy per-instrument loading, added `src/components/PageSkeleton.tsx` + 14 `loading.tsx` route files, and added optimistic `pendingHref` feedback in `src/components/AppShell.tsx`.
  - **P2 (#3) — Deduplicate Signed-In Instrument Switchers**: Conditionally rendered in-page `Guitar | Ukulele` toggles strictly when `isGuest === true` across `TunerClient.tsx`, `ChordsClient.tsx`, and `FretboardClient.tsx`; updated signed-in page headings dynamically (`Guitar Tuner` / `Ukulele Tuner`, `Guitar Chord Library` / `Ukulele Chord Library`).
  - **P2 (#4) — Tuner UI/UX & Interactive Headstock Redesign**: Added `navigator.permissions.query({ name: "microphone" })` zero-friction auto-start for returning users and centered pulsing `"Tap to Start Tuning"` CTA (switching to corner `"Pause Mic"` pill when listening), slimmed controls to a single row (`Tuning Preset`, `Auto / Chromatic`, icon-only lock-chime toggle), replaced the static arc with a wide horizontal sliding pitch ribbon (`← Too Low · Tighten Peg` / `IN TUNE ✓` / `Too High · Loosen Peg →`), added an All-Strings Progress Strip + `"All Strings Tuned! Start Practicing →"` banner, added a Guitar `3×3` vs `6-in-line` headstock toggle + active string-vibration highlights + dismissible `"Locked: <Note> ×"` header chip in `HeadstockSvg.tsx`.
  - **P2 (#5) — Practical Usage Chord Sorting & Family Categories**: Added `sortChordsByUsage`, `BEGINNER_ESSENTIAL_SYMBOLS`, and sort modes (`usage`, `major-first`, `alpha`) in `src/core/chords/catalog.ts` (Guitar Essentials: `G, C, D, E, A, Em, Am, Dm`; Ukulele Essentials: `C, F, G, A, D, Am, Em, Dm, G7`; natural roots before sharps/flats); added One-Tap Category Pills, explicit Sort dropdown, grouped `"Beginner Essentials"` vs `"More Chords"` sections, and `"Show More Chords (showing X of Y)"` pagination in `ChordsClient.tsx`.
  - **P2 (#6) — Settings Security Collapse & Visibility Toggles**: Collapsed `"Change Password"` behind a compact `"Password & Security"` card (`open-change-password-btn`) with `44×44 px` `"Cancel"` button and `Eye`/`EyeOff` password visibility toggles on both inputs in `src/components/SettingsClient.tsx`.
- **Files Created / Modified**:
  - `src/app/{error,global-error}.tsx`, `src/lib/{catalog-cache,auth}.ts`, `src/components/PageSkeleton.tsx`, 14 `src/app/**/loading.tsx` skeletons, `package.json`.
  - `src/app/{dashboard,learn,learn/[instrument]/[lessonId],songs,songs/[songId],songs/local-looper,practice,tuner,fretboard,ear-training,jam}/page.tsx`, `src/app/{signup,login}/page.tsx`.
  - `src/core/chords/catalog.ts`, `src/components/{AppShell,ChordDiagram,VexTabSnippet,LessonPlayerClient,SongPlayerClient,ChordsClient,FretboardClient,SettingsClient,TunerClient,TunerMeter,HeadstockSvg}.tsx`.
  - `src/tests/unit/chords-scales.test.ts`, `src/tests/e2e/{review-round3,tuner,responsive}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`12` files, `62/62` tests including new Guitar/Ukulele default essential chord ordering assertions in `chords-scales.test.ts`).
  - `npm run build`: Passed (`Next.js 15.5.29`, `39` static/dynamic routes compiled with zero `prisma:error` build warnings + AudioWorklets + BasicPitch models).
  - `npm run test:e2e`: Passed (`19/19` Playwright E2E tests in `17.3m`, including `review-round3.spec.ts` verifying Beginner Guitar Em/A lesson & VexFlow TAB, `Campfire Sunrise` song detail, sorted Chord Library, deduplicated switchers, collapsed Settings password form + Eye toggle, `tuner.spec.ts`, and `responsive.spec.ts` across Phone `390×844`, iPad Portrait `820×1180`, iPad Landscape `1180×820`, and Laptop `1440×900`).
- **Known Gaps / Next Iteration Handoff**:
  - All Round 3 items (`#1–#6`) resolved and committed on `main`. Ready for remote GitHub push once `origin` remote URL / auth is configured.


## Iteration 12 — 2026-12-01 17:14
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Round 3 Performance, Crash, Navigation & Tuner UX Review (`review.md`, Items `#1–#6`)
- **What Was Added / Changed**:
  - **P0 (#1) — Error Boundaries & Client Rendering Crash Guards**: Added Dark Mode `src/app/error.tsx` and `src/app/global-error.tsx` featuring guarded one-time `sessionStorage`-backed recovery reload on `ChunkLoadError` / dynamic import failures alongside `"Try Again"` (`reset()`) and `"Return to Dashboard"` CTAs. Wrapped `SVGuitarChord` drawing in `src/components/ChordDiagram.tsx` and lazy VexFlow SVG rendering in `src/components/VexTabSnippet.tsx` inside `try/catch` + `.catch()` with clean inline chord-fret / ASCII-TAB fallbacks. Added defensive null/array guards across `LessonPlayerClient.tsx` and `SongPlayerClient.tsx`.
  - **P1 (#2) — Eliminate Remote DB Waterfalls, Add `loading.tsx` Skeletons & Speed Up Auth**: Created `src/lib/catalog-cache.ts` wrapping static `lesson` and public `song` queries in `unstable_cache` (`revalidate: 3600`, auth checked prior to cache/DB access so static `next build` emits zero DB errors). Wrapped `getSessionAccount` and `getCurrentSessionUser` in React `cache()` and added lean `getSessionWithProfiles()` in `src/lib/auth.ts` (avoiding unused 4-table `knownChords`/`skillMasteries` joins across `/tuner`, `/learn`, `/fretboard`, `/ear-training`, `/jam`, `/learn/[instrument]/[lessonId]`). Lowered `BCRYPT_ROUNDS` from `12` to `10`, switched `signup/page.tsx` and `login/page.tsx` to `useRouter().replace()` + `refresh()`, enabled `"dev": "next dev --turbopack"` in `package.json`, switched `chords-db` JSON loading in `src/core/chords/catalog.ts` to lazy per-instrument loading, added `src/components/PageSkeleton.tsx` + 14 `loading.tsx` route files, and added optimistic `pendingHref` feedback in `src/components/AppShell.tsx`.
  - **P2 (#3) — Deduplicate Signed-In Instrument Switchers**: Conditionally rendered in-page `Guitar | Ukulele` toggles strictly when `isGuest === true` across `TunerClient.tsx`, `ChordsClient.tsx`, and `FretboardClient.tsx`; updated signed-in page headings dynamically (`Guitar Tuner` / `Ukulele Tuner`, `Guitar Chord Library` / `Ukulele Chord Library`).
  - **P2 (#4) — Tuner UI/UX & Interactive Headstock Redesign**: Added `navigator.permissions.query({ name: "microphone" })` zero-friction auto-start for returning users and centered pulsing `"Tap to Start Tuning"` CTA (switching to corner `"Pause Mic"` pill when listening), slimmed controls to a single row (`Tuning Preset`, `Auto / Chromatic`, icon-only lock-chime toggle), replaced the static arc with a wide horizontal sliding pitch ribbon (`← Too Low · Tighten Peg` / `IN TUNE ✓` / `Too High · Loosen Peg →`), added an All-Strings Progress Strip + `"All Strings Tuned! Start Practicing →"` banner, added a Guitar `3×3` vs `6-in-line` headstock toggle + active string-vibration highlights + dismissible `"Locked: <Note> ×"` header chip in `HeadstockSvg.tsx`.
  - **P2 (#5) — Practical Usage Chord Sorting & Family Categories**: Added `sortChordsByUsage`, `BEGINNER_ESSENTIAL_SYMBOLS`, and sort modes (`usage`, `major-first`, `alpha`) in `src/core/chords/catalog.ts` (Guitar Essentials: `G, C, D, E, A, Em, Am, Dm`; Ukulele Essentials: `C, F, G, A, D, Am, Em, Dm, G7`; natural roots before sharps/flats); added One-Tap Category Pills, explicit Sort dropdown, grouped `"Beginner Essentials"` vs `"More Chords"` sections, and `"Show More Chords (showing X of Y)"` pagination in `ChordsClient.tsx`.
  - **P2 (#6) — Settings Security Collapse & Visibility Toggles**: Collapsed `"Change Password"` behind a compact `"Password & Security"` card (`open-change-password-btn`) with `44×44 px` `"Cancel"` button and `Eye`/`EyeOff` password visibility toggles on both inputs in `src/components/SettingsClient.tsx`.
- **Files Created / Modified**:
  - `src/app/{error,global-error}.tsx`, `src/lib/{catalog-cache,auth}.ts`, `src/components/PageSkeleton.tsx`, 14 `src/app/**/loading.tsx` skeletons, `package.json`.
  - `src/app/{dashboard,learn,learn/[instrument]/[lessonId],songs,songs/[songId],songs/local-looper,practice,tuner,fretboard,ear-training,jam}/page.tsx`, `src/app/{signup,login}/page.tsx`.
  - `src/core/chords/catalog.ts`, `src/components/{AppShell,ChordDiagram,VexTabSnippet,LessonPlayerClient,SongPlayerClient,ChordsClient,FretboardClient,SettingsClient,TunerClient,TunerMeter,HeadstockSvg}.tsx`.
  - `src/tests/unit/chords-scales.test.ts`, `src/tests/e2e/{review-round3,tuner,responsive}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`12` files, `62/62` tests including new Guitar/Ukulele default essential chord ordering assertions in `chords-scales.test.ts`).
  - `npm run build`: Passed (`Next.js 15.5.29`, `39` static/dynamic routes compiled with zero `prisma:error` build warnings + AudioWorklets + BasicPitch models).
  - `npm run test:e2e`: Passed (`19/19` Playwright E2E tests in `17.3m`, including `review-round3.spec.ts` verifying Beginner Guitar Em/A lesson & VexFlow TAB, `Campfire Sunrise` song detail, sorted Chord Library, deduplicated switchers, collapsed Settings password form + Eye toggle, `tuner.spec.ts`, and `responsive.spec.ts` across Phone `390×844`, iPad Portrait `820×1180`, iPad Landscape `1180×820`, and Laptop `1440×900`).
- **Known Gaps / Next Iteration Handoff**:
  - All Round 3 items (`#1–#6`) resolved and committed on `main`. Ready for remote GitHub push once `origin` remote URL / auth is configured.


## Iteration 13 — 2026-12-01 17:39
- **Agent / Author**: Gemini Hydrogen
- **PRD Reference**: Round 4 End-to-End Code & Functionality Review (`review.md`, Items `#1–#9`)
- **What Was Added / Changed**:
  - **P0 (#1) — Restored Dependencies & Vercel Build Scripts in `package.json`**: Restored `@tombatossals/chords-db@^0.5.1`, `svguitar@^2.11.0`, `tonal@^6.18.0`, `vexflow@^5.11.0`, `fft.js@^4.0.4`, `ts-fsrs@^5.4.2`, `@spotify/basic-pitch@^1.0.1`, `@tensorflow/tfjs@^3.21.0`, and `signalsmith-stretch@^1.3.2` along with `"postinstall": "prisma generate"` and `"vercel-build": "prisma generate && prisma migrate deploy && npm run build:worklet && next build"`; added a `package.json` dependency/license regression guard in `src/tests/unit/v2-phase8.test.ts`.
  - **P0 (#2) & P1 (#4) — Fixed `ChordChromagramDrill` API Contract, Mic Abort Guards, `noMicMode` & Metronome Stop**: Updated `saveScore()` in `src/components/ChordChromagramDrill.tsx` to post `targetKey: candidates.slice(0, 6).join("-")` matching `createDrillSchema`, removed unsupported fields, and surfaced inline save error banners (`chroma-save-error`); added `micSeqRef`/`isMountedRef` stale-request cleanup in `startMic()`, honored `noMicMode` with an explanatory banner, and stopped `useMetronomeStore.getState()` when starting the chromagram mic.
  - **P1 (#3) — Eliminated Answer Spoilers in "No Guitar?" Fretboard Sprint**: Added `hideLabels?: boolean` to `src/components/FullNeckFretboard.tsx` and enabled it during `mode === "sprint"` in `src/components/FretboardClient.tsx` so frets 0–15 render neutral uniform dots with zero note labels or scale-root colors until tapped (keeping `data-testid="fretboard-cell-{string}-{fret}"` and sticky open-string labels intact); updated `src/tests/e2e/v2-phase6.spec.ts` to assert zero pre-tap `<text>` spoilers.
  - **P1 (#5) — `PracticeJournalClient` Object URL Cleanup & Instrument-Switch Reset**: Added `pendingBlobUrlRef` cleanup on unmount, replacement, and after `saveTake()` succeeds in `src/components/PracticeJournalClient.tsx`, and reset `compareAId`, `compareBId`, `soloReview`, and `analysisError` cleanly whenever switching `Guitar ↔ Ukulele`.
  - **P1 (#6) — `LocalLooperClient` 50 MB Guard & Metronome Dock Stop**: Rejected files exceeding `50 MB` prior to `decodeAudioData()` with a clear inline error and invoked `useMetronomeStore.getState().stop()` before playback in `src/components/LocalLooperClient.tsx`.
  - **P1 (#7) — `RhythmTrainerClient` Calibration Resource Cleanup & Minimum Onset Guard**: Stored 4-click calibration `AudioContext` and `setTimeout` ID in refs with unmount cleanup, and aborted saving latency when `<2` hits are captured instead of overwriting saved latency with `0`.
  - **P2 (#8) — Desktop Sidebar Vertical Scroll & Mobile "More" Pending Feedback**: Added `overflow-y-auto min-h-0 pr-1` to the desktop sidebar `<nav>` (verified `Log out` stays within `1280×720`) and wired `setPendingHref` + spinner feedback into `mobile-more-nav-menu` links in `src/components/AppShell.tsx`.
  - **P2 (#9) — Dedicated Private `"journal"` Bucket & Verified Stored Sizes**: Added `"journal"` to `MediaBucket` in `src/lib/storage.ts`, switched signed upload/playback/delete operations to `"journal"` in `src/lib/journal-local-storage.ts`, added `getStoredJournalFileByteSize()` to verify stored local file byte size before persisting `JournalEntry` in `src/app/api/journal/route.ts` (deleting orphaned local uploads on quota failure), and added `bucket === "journal"` E2E check in `src/tests/e2e/v2-phase7.spec.ts`.
- **Files Created / Modified**:
  - `package.json`, `src/lib/{storage,journal-local-storage}.ts`, `src/app/api/journal/route.ts`.
  - `src/components/{AppShell,ChordChromagramDrill,FullNeckFretboard,FretboardClient,PracticeJournalClient,LocalLooperClient,RhythmTrainerClient}.tsx`.
  - `src/tests/unit/v2-phase8.test.ts`, `src/tests/e2e/{v2-phase6,v2-phase7,v2-phase8}.spec.ts`.
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`12` files, `63/63` tests including Round 4 dependency/licensing guard).
  - `npm run build`: Passed (`Next.js 15.5.29`, `39` static/dynamic routes compiled + all 3 AudioWorklets + BasicPitch models).
  - `npm run test:e2e`: Passed (`19/19` Playwright E2E tests in `17.8m`, verifying zero pre-tap sprint spoilers, `CHORD_CHROMAGRAM` HTTP `201` drill save, `bucket: "journal"` signed upload flow, `1280×720` sidebar layout, and full regression across all V1–V2.5 features & viewports).
- **Known Gaps / Next Iteration Handoff**:
  - All 9 Round 4 items resolved and verified; committed on local `main`.


## Iteration 14 — 2026-12-06 05:25
- **Agent / Author**: Gemini Hydrogen
- **Reference**: QA Audit Fix Handover (`AppShell.tsx` review fixes + full post-fix verification & live Chrome re-check)
- **What Was Added / Changed**:
  - **AppShell Race & Navigation Fixes (`src/components/AppShell.tsx`)**:
    - Serialized `handleInstrumentSwitch` using `inFlightSwitchRef.current` so concurrent switches cannot overlap `PATCH /api/me/settings` requests.
    - Tracked `lastConfirmedInstrumentRef` (synced on initial hydration, non-switching store updates, and confirmed `PATCH` `200` responses) so failed switches always roll back to the last DB-confirmed instrument.
    - Updated `handleNavClick` to clear `pendingNavHrefRef.current = null` and `setPendingHref(null)` when clicking the current `pathname`.
    - Separated `router.push(queuedHref)` from `router.refresh()` using `startTransition` and `pathnameRef` (calling `router.refresh()` only when staying on the current route).
- **Tests & Build Verification Run (Post-Edit)**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`12` test files, `63/63` tests in `932ms`).
  - `npm run build`: Passed (`Next.js 15.5.29`, `40/40` static/dynamic pages compiled + `public/worklets/{pitch,onset,chroma}-processor.js` + `public/models/basic-pitch/`).
  - `npm run test:e2e`: Passed (`19/19` Playwright E2E tests in `10.6m` against restarted production server `npm run start` on `http://localhost:3000`).
- **Live Chrome Re-Check (`1440×900` Desktop & `390×844` Phone)**:
  - **Verified Fixed / Passing**:
    - Zero `/favicon.ico` `404` errors across all 15 tested routes (`/icon.svg` returned `200`/`304`).
    - Fast-nav instrument switch (`/dashboard` Guitar + immediate `Tuner` click -> rendered `Guitar Tuner`) and current-route click during switch (`/tuner` Ukulele + immediate `Tuner` click -> stayed on `Ukulele Tuner`) worked without stale queued redirects.
    - Light Mode `/dashboard` card contrast and white-on-orange primary button contrast resolved: Lighthouse Accessibility scored **100** on `/`, `/dashboard` (Light & Dark), `/learn`, `/tuner`, `/chords`, and `/settings`.
    - `/jam` Backing Mixer sliders now have accessible labels (`Agentic Browsing 100`, Accessibility `96`).
    - `/practice` (OMC) and `/fretboard` (Sprint) initial timers show `1:00`; `/dashboard` Recent Drill Scores renders `"Open-Chord Mic · C, F, G, Am, Dm, G7 0%"`; Phone `390×844` `More navigation` drawer includes functional `Dark Mode`/`Light Mode` toggle and `Log out`; `/signup` and `/onboarding` form attribute DevTools warnings resolved.
  - **Remaining Gaps Observed**:
    - Staying on `/dashboard` when switching Guitar ↔ Ukulele still showed stale server-rendered Guitar text/lessons after `PATCH /api/me/settings` (`200`) + `GET /dashboard?_rsc=...` (`200`) until a manual browser reload.
    - Remote DB/SSR latency remains high (`LCP: 5,828 ms`, `TTFB: 6 ms`, `Element render delay: 5,822 ms`, `CLS: 0.00`; auth/write APIs `11–16s`; SSR transitions `4–12s`).
    - Denied-mic inline alerts were inconclusive in interactive macOS Chrome (native permission prompt stayed pending rather than rejecting `getUserMedia`).
    - Minor remaining UI/A11y items: `/jam` `"Tap any fret dot to audition note"` `text-slate-500` contrast (`3.91:1`); `/tuner` headstock peg `label-content-name-mismatch` still flagged by Lighthouse; missing `id`/`name` form attributes on `/jam`, `/fretboard`, `/journal`, `/songs`, `/chords`, `/ear-training`; floating `Metronome` pill still overlaps content at `scrollY = 0` on `/dashboard` (desktop/phone) and `/settings` (`390×844`).


## Iteration 15 — 2026-12-13 04:30
- **Agent / Author**: Gemini Hydrogen
- **Reference**: Remaining QA Audit Gaps Fix Pass (Dashboard reactivity, query parallelization, Metronome dock non-overlap, A11y/contrast, denied-mic alert, form `id`/`name` cleanup)
- **What Was Added / Changed**:
  - **Reactive `/dashboard` & Reduced DB Round-Trips (`src/components/DashboardClient.tsx`, `src/app/dashboard/page.tsx`, `src/app/api/me/settings/route.ts`)**:
    - Extracted `DashboardClient` subscribing to `useAppStore((s) => s.activeInstrument)` and precomputing `viewsByInstrument` (`GUITAR` & `UKULELE`) on the server so switching Guitar ↔ Ukulele in the sidebar updates `/dashboard` instantaneously without waiting on an RSC reload.
    - Set `export const dynamic = "force-dynamic"` on `dashboard/page.tsx`, switched initial auth fetch from deep 5-table `getCurrentSessionUser()` to `getSessionAccount()` followed by one parallel `Promise.all` batch across profiles, custom songs, drill records, `userLessonProgress.groupBy`, and ear training scores, and added `revalidatePath("/", "layout")` + `revalidatePath("/dashboard")` in `PATCH /api/me/settings`.
  - **Non-Overlapping Metronome Dock (`src/components/MetronomeWidget.tsx`, `src/components/AppShell.tsx`, `src/app/{tuner,fretboard,chords}/page.tsx`)**:
    - Replaced the fixed bottom-right floating `Metronome` pill with an inline top-right utility strip button (`flex justify-end` above page content in `AppShell` and guest views) and anchored the `Precision Metronome` dialog cleanly at top-right (`fixed top-[68px] xl:top-16 right-3 sm:right-6 z-50`), eliminating overlap at `scrollY = 0` on both `1440×900` Desktop and `390×844` Phone viewports.
  - **Accessibility, Contrast & Denied-Mic Feedback (`src/components/HeadstockSvg.tsx`, `src/components/JamTrackClient.tsx`, `src/components/RhythmTrainerClient.tsx`)**:
    - Removed redundant `aria-label` on `HeadstockSvg` peg buttons in favor of whitespace-separated visible text + `<span className="sr-only"> — play reference tone</span>` and increased Light Mode secondary label contrast (`text-slate-600 dark:text-slate-400`), resolving Lighthouse `label-content-name-mismatch`.
    - Updated `"Tap any fret dot to audition note"` in `JamTrackClient.tsx` from `text-slate-500` (`3.91:1`) to `text-slate-600 dark:text-slate-300`.
    - Added inline `micError` alert (`data-testid="rhythm-mic-error"`) in `RhythmTrainerClient.tsx` for `noMicMode`, unsupported `getUserMedia`, and denied-mic errors.
  - **Form Control `id`/`name` Completeness (`src/components/{Chords,Fretboard,JamTrack,LocalLooper,MetronomeWidget,Practice,PracticeJournal,RhythmTrainer,Settings,SongPlayer,Songs,Tuner}Client.tsx`)**:
    - Added explicit `id` and `name` attributes to every remaining `<input>`, `<select>`, and `<textarea>` across `src/` (`0` remaining).
- **Tests & Verification Run**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`12` test files, `63/63` tests in `1.03s`).
  - `npm run build`: Passed (`Next.js 15.5.29`, `39/39` static/dynamic pages compiled + AudioWorklets + BasicPitch models).
  - **Supabase Restore & Full DB Verification (`supabase_mcp`)**: Restored paused project `oppxriiwcdkvhviscofs` (`INACTIVE` → `ACTIVE_HEALTHY`); `npx prisma migrate status` confirmed `Database schema is up to date!`.
  - `npm run test:e2e`: Passed (**`19/19`** Playwright E2E tests in `10.5m` against restarted production server `http://localhost:3000`).
  - **Live Chrome Verification (`1440×900` Desktop & `390×844` Phone, both guest & fresh authenticated session `qa_final_202612130512@example.com`)**:
    - `/dashboard` Instant Instrument Switch: Switching `Guitar ↔ Ukulele` in the sidebar updated subtitle, Week-1 Survival Guide, Daily Practice routine, Quick Actions, and Recommended Lessons **immediately without browser reload** alongside `PATCH /api/me/settings [200]`.
    - Metronome Dock Clearance (`scrollY = 0`): Sits in its own dedicated top-right utility row with **0 overlap** across `/tuner`, `/chords`, `/fretboard`, `/dashboard` (`1440×900` & `390×844`), and `/settings` (`390×844`).
    - `/tuner`: Lighthouse Accessibility **100** (`Passed: 30, Failed: 0`, `label-content-name-mismatch` resolved).
    - `/jam`: Lighthouse Accessibility **100** (`Passed: 31, Failed: 0`, `"Tap any fret dot to audition note"` contrast fixed), Best Practices **100**, SEO **100**, Agentic Browsing **100**.
    - Console, Network & Form Attributes: `0` `/favicon.ico` `404`s, `0` console/runtime errors, `0` HTTP `>= 400` responses, and `0` DevTools `"A form field element should have an id or name attribute"` warnings across `/`, `/login`, `/signup`, `/tuner`, `/chords`, `/fretboard`, `/dashboard`, `/jam`, `/practice`, `/songs`, `/journal`, `/ear-training`, and `/settings`.
    - `/dashboard` Performance Trace & Navigation Timings: LCP improved from `5,828 ms` → **`4,964 ms`** (`TTFB: 12 ms`, `Element render delay: 4,951 ms` over remote Sydney Supabase DB, `CLS: 0.00`); SPA sidebar navigations (`/practice` → `/songs` → `/journal` → `/ear-training`) measured **`~1s`**; onboarding/auth DB round-trips measured `~8–14s` locally due to remote `ap-southeast-2` RTT.


## Iteration 16 — 2026-12-15 18:25
- **Agent / Author**: Gemini Hydrogen
- **Reference**: Continuous Improvement Loop (Supabase Security/Perf Hardening, SSR Parallelization, Audio Coordination, Bundle Optimization, Prisma Resilience, Light Mode Contrast, VexFlow & A11y Fixes, Full Live Chrome + E2E Verification)
- **What Was Added / Changed**:
  - **Database Security, Connection Resilience & Transaction Timeout (`prisma/migrations/20261214113600_security_rls_and_perf_indexes/`, `src/lib/prisma.ts`, `src/app/api/journal/route.ts`, `src/lib/instrument-profile.ts`)**:
    - Applied RLS policies across all 17 `public` tables and added 11 covering indexes; configured `buildSafeDatabaseUrl()` to cap `connection_limit=10` on PgBouncer/Supavisor URLs, cached `globalForPrisma.prisma` unconditionally in production as well as development, and retried idempotent `READ_OPERATIONS` on transient `P1017` closed-connection errors.
    - Added `{ maxWait: 10_000, timeout: 25_000 }` to the interactive `prisma.$transaction(...)` in `POST /api/journal` so remote Supabase round-trips never hit Prisma's 5s `P2028` transaction expiration.
    - Extracted `ensureInstrumentProfile()` (`src/lib/instrument-profile.ts`) and shared `loadAnnotatedSrsQueue()` (`src/lib/srs-queue.ts`) to eliminate redundant `upsert` writes and duplicate SRS queue logic across SSR and API routes.
  - **SSR Parallelization, Bundle Size & Audio Coordination (`src/app/{dashboard,practice,songs,learn,journal}/`, `src/lib/catalog-cache.ts`, `src/audio/audio-coordinator.ts`, `src/core/dsp/chromagram-fft.ts`)**:
    - Consolidated shared catalog queries via `getCachedPublicSongSummaries()`, parallelized `/dashboard` and `/practice` initial data loading (`OMC_PRESET_PAIRS` shared in `src/core/practice/routine.ts` with `PracticeClient.tsx` to skip redundant mount fetches).
    - Converted top-level `"smplr"` imports in `sound-engine.ts` and `jam-engine.ts` to lazy dynamic `import("smplr")` calls; reused scratch typed-array buffers inside `chromagram-fft.ts` while returning non-aliased output arrays.
    - Added `registerAudioStopper` / `stopOtherAudio` / `stopAllCoordinatedAudio` in `src/audio/audio-coordinator.ts` across Metronome, Jam Tracks, Local Looper, Rhythm Trainer, Song Player, and Practice tabs.
  - **UI, Light Mode Contrast, VexFlow & WCAG 2.5.3 Accessibility Fixes**:
    - Extracted shared `src/core/practice/drill-labels.ts` (`formatDrillDisplayName`, `formatMasteryDisplayName`, `formatSprintTarget`) so `FRETBOARD_SPRINT` records and legacy mastery rows render `"Fretboard Sprint (Note Locations)"` cleanly on `/dashboard`; formatted `/journal` compare dropdown labels (`milestoneTag.replace("_", " ")`); synced `/practice` header `displayFocusSummary` dynamically with live `srsCards`; added `id`/`name` attributes on `/songs` search/filter controls and removed conflicting `relative` class on mobile `<header>` in `AppShell.tsx`.
    - Fixed Light Mode contrast (`brand-700`/`slate-600`/`slate-700`/`emerald-700` light variants) across `JamTrackClient.tsx`, `FretboardClient.tsx`, `SongPlayerClient.tsx`, `LocalLooperClient.tsx`, `SongsClient.tsx`, `ChordsClient.tsx`, `HeadstockSvg.tsx`, `TunerClient.tsx`, `GuestHeader.tsx`, and `PracticeClient.tsx`; removed opacity-dropping `animate-pulse` from `TunerMeter.tsx` `"Tap to Start Tuning"` CTA.
    - Updated `VexTabSnippet.tsx` to measure `svg.getBBox()` after rendering onto a tall temporary canvas and set a tight vertical `viewBox` + Light/Dark CSS styling, fixing bottom clipping of the `TAB` clef `B` glyph.
    - Updated `FullNeckFretboard.tsx` to render `<svg role={onFretClick ? "group" : "img"}>` and separate each interactive `<g role="button">` (`<rect>` + `<circle>`) from its sibling decorative `<text aria-hidden="true" style={{ pointerEvents: "none" }}>`, exposing all 96 focusable cell buttons cleanly while eliminating `label-content-name-mismatch` across all label modes.
    - Added regression unit tests in `src/tests/unit/iteration-audit-fixes.test.ts`.
- **Verification Outputs (Post-Final Edit)**:
  - `npm run typecheck`: Passed (`0` errors).
  - `npm run lint`: Passed (`No ESLint warnings or errors`).
  - `npm run test:unit`: Passed (`13` test files, `72/72` tests in `1.09s`).
  - `npm run build`: Passed (`Next.js 15.5.29`, `39/39` routes + `public/worklets/{pitch,onset,chroma}-processor.js` + `public/models/basic-pitch/`).
  - `npx playwright test --reporter=list`: Passed (**`19/19`** in `6.2m` against production server on `http://localhost:3000` with `DATABASE_URL` overridden in-process to Supabase Session Mode `:5432` from `.env`'s `DIRECT_URL` + `connection_limit=10`, without modifying `.env`).
  - **Live Chrome Verification (`1440×900` Desktop & `390×844` Phone, Dark & Light Mode, user `liveqa-1797334400@firstfret.test`)**:
    - `0` console errors and `0` HTTP `>= 400` responses across full multi-route audit + targeted post-edit re-checks.
    - Lighthouse Accessibility **100** (`Failed: 0`, zero `label-content-name-mismatch`, zero contrast failures) across `/dashboard`, `/jam`, `/fretboard` (`Note Names`, `Scale Degrees`, `CAGED Zones`), `/songs`, `/songs/[songId]`, `/songs/local-looper`, `/tuner`, `/learn/guitar/...`, `/journal`, and `/practice`.
    - Confirmed `role="group"` fretboard tree exposes all 96 `button` cells (`Tab` + `Enter` and pointer clicks verified), `VexTabSnippet` `TAB` clef renders unclipped in Light and Dark modes, and `390×844` phone views + mobile drawer + Metronome dock show zero horizontal overflow.
