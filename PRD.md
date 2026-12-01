# FirstFret — Product Requirements Document (PRD)

**Version:** 2.0 (V1 + Full V2/V2.5 Free Feature Expansion — Implementation-Ready Specification)  
**Date:** November 30, 2026  
**Target Implementation Audience:** Any AI Coding Agent (at Gemini Hydrogen-grade implementation, testing, and verification depth) or Human Engineer  
**Product Scope:** Free, All-Levels Guitar & Ukulele Learning Web Application (PWA-Ready, Future iOS/Android Portable)

---

## 1. Executive Summary & Product Vision

### 1.1 Vision
**FirstFret** is a completely free, all-in-one web application designed to take anyone from picking up a **Guitar** or **Ukulele** for the very first time all the way to professional-level playing. Every feature is unlocked upon signing up with an **Email ID and Password** (no social/Google OAuth, no paywalls, no subscription tiers). Authentication exists solely to persist user progress, practice streaks, chord-change personal bests, and skill mastery across devices.

### 1.2 Research-Backed Core Design Principles
Industry retention data reveals why most self-taught string players quit—and dictates FirstFret's product architecture:

1. **Solve the 90% Drop-Off & 45% "No Progress" Plateau**: Industry estimates cited by Fender indicate up to **90%** of new guitar players quit within their first year ([MusicRadar](https://www.musicradar.com/news/90-of-beginner-guitar-players-give-up-within-a-year-says-fender)). In a 2026 study of returning learners, **45%** quit because they felt they made no progress, **44%** because life interrupted their routine, **17%** because practice wasn't fun, and **16%** because they felt overwhelmed ([Gibson App Guitar Learning Report 2026](https://www.gibson.app/guitar-practice-statistics)). FirstFret counters this with an opinionated **Daily Practice Assistant** and a granular **Skill Mastery Tracker** (making micro-progress like `F → D: 18 → 35 switches/min` visible).
2. **Optimize for the Week-1 Habit Loop**: Beginners who practice **5+ days in Week 1** achieve **66% 30-day retention** (and **81%** for all 7 days) compared to just **3%** for 1 day ([Gibson App Guitar Learning Report 2026](https://www.gibson.app/guitar-practice-statistics)). FirstFret uses short, frictionless 15-minute daily routines and a forgiving streak mechanic.
3. **Target the 85–95% Difficulty Sweet Spot & Day 3–5 Song Milestone**: Beginners hitting **85–95% of notes/changes** in Week 1 are **1.7x** as likely to stay at 1 month compared to <70%, and playing a recognizable song by **Days 3–5** correlates with **1.5x** higher 30-day retention ([Gibson App Guitar Learning Report 2026](https://www.gibson.app/guitar-practice-statistics)). FirstFret starts beginners on high-success chord shapes and unlocks playable songs by Day 3 using a **"Songs I Can Play"** chord filter.
4. **First-Class Dual-Instrument Architecture (Not a Re-Skinned Guitar App)**: Ukulele has distinct physics—**re-entrant tuning (`G4–C4–E4–A4`)** where the 4th string is pitched higher than C4/E4, **Low-G (`G3`)**, **Baritone (`D3–G3–B3–E4`)**, **no-pick strumming**, **chucking**, and **Campanella** fingerstyle ([UkeBuddy](https://ukebuddy.com/ukulele-tuner), [Ukulele Warrior](https://ukulelewarrior.com/campanella)). Every audio engine, chord diagram, and curriculum module natively understands instrument tuning and octave rules.
5. **Zero Mic-Friction Option**: Strict or buggy polyphonic mic scoring frequently frustrates beginners into "playing the app instead of playing music" ([Kala App vs Yousician](https://www.kalaukuleleapp.com/2026/10/07/kala-app-vs-yousician-for-ukulele/)). FirstFret pairs real-time Web Audio pitch detection (essential for the Tuner and single-note/check drills) with a **No-Mic Play-Along Mode** for stress-free strumming and songs.
6. **Design for Real-World Demographics & Practice Hours**: **43%** of learners are aged **40+** (and 40–69-year-olds retain **4x** better at 1 month than teens), and practice peaks sharply between **7:00–8:00 PM local time** ([Gibson App Guitar Learning Report 2026](https://www.gibson.app/guitar-practice-statistics)). FirstFret defaults to a clean, high-contrast **Dark Mode** with generous typography and uncluttered fretboard diagrams.

---

## 2. Target Personas & Core User Journeys

| Persona | Profile & Goals | Key Friction Points | FirstFret Journey |
| :--- | :--- | :--- | :--- |
| **A. Day-1 Beginner** | Just bought an acoustic guitar or soprano ukulele. Wants to play a real song quickly. | Out-of-tune strings, sore fingertips, string buzz, slow chord changes, YouTube overwhelm. | Email/Password Sign-Up → Select Instrument & Beginner → Pre-Session Tuner (with peg direction cues) → Day 1 Lesson (2 easy chords) → 60s One-Minute Changes → Plays first 2-chord song by Day 3. |
| **B. Returning / Self-Taught Player** | Knows open chords (G, C, D, Em) but stalls on F/B♭ barre chords, rhythm, or switching cleanly. | Bored by "how to hold a pick" lessons; lacks structured routine; hits a plateau. | Email/Password Sign-Up → Takes 2-min **Diagnostic Placement** → Placed at Intermediate → Daily Practice Routine targets weak transitions (`F→D`) + synced strumming trainer + A-B song looper. |
| **C. Intermediate → Pro** | Wants fretboard fluency (CAGED, scales, modes), fingerstyle/Campanella, ear training, and jazz/advanced repertoire. | Fragmented tools (separate tuner, metronome, chord charts, ear trainer, tab player). | Uses Full-Neck Interactive Fretboard (scale overlays), Advanced Lessons, Ear Training drills, and Practice Song Player (25%–125% tempo + A-B loop). |
| **D. Dual-Instrument Learner** | Guitarist learning Ukulele (or vice versa). | Confuses GCEA chord shapes with guitar shapes; forgets High-G vs Low-G tuning. | Uses top-bar **Instrument Switcher** (maintains separate level, known chords, and progress per instrument). |

---

## 3. Recommended Tech Stack & Architecture

To enable fast, reliable implementation by any AI coding agent (at Gemini Hydrogen-grade precision) and future code-sharing with **iOS/Android** (via React Native / Expo), FirstFret enforces a strict separation between **pure TypeScript domain/DSP logic** (`src/core/`) and **UI/browser adapters**.

### 3.1 Application Stack
- **Framework**: **Next.js 15+ (App Router)** with **React 19** and **TypeScript (strict mode)**.
- **Styling & UI**: **Tailwind CSS** + accessible component primitives (Radix UI / shadcn-style components). PWA-ready (`manifest.json` + responsive mobile-first layouts).
- **Authentication**: **Email ID + Password ONLY** (no Google/social OAuth). Implemented via Next.js Route Handlers (`/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`) using **`bcryptjs`** (cost factor `12`, pure JS with zero native build friction) or Node's built-in `crypto.scrypt` for salted password hashing, paired with **PostgreSQL-backed HTTP-only `Secure`, `SameSite=Lax` session cookies** (30-day rolling expiration).
- **Hosting & Deployment**: **Vercel** (zero-config Next.js App Router hosting, automatic HTTPS required for Web Audio `getUserMedia`/`AudioWorklet`, Edge CDN, and per-PR preview deployments).
- **Database & ORM**: **Supabase PostgreSQL** with **Prisma ORM**. Configure Supabase's PgBouncer Transaction Pooler (`DATABASE_URL`, port `6543`, `?pgbouncer=true`) for Vercel serverless runtime queries and the Direct/Session URL (`DIRECT_URL`, port `5432`) for `prisma migrate deploy` (with local Docker Postgres supported for local dev/CI).
- **Blob / Media Storage (Images, Videos & Audio)**: **Supabase Storage** (`@supabase/supabase-js`) with dedicated public CDN-cached buckets (`images`, `audio-samples`, `lesson-videos`) and `Cache-Control: public, max-age=31536000, immutable` headers. Wrap all storage reads/uploads behind a thin `src/lib/storage.ts` abstraction so heavy video/audio assets can be seamlessly offloaded to zero-egress storage (e.g., Cloudflare R2) or embedded video if free-tier egress limits are ever exceeded.
- **State Management**: React Server Components + lightweight client store (**Zustand**) for active audio state, instrument selection, metronome BPM, and practice timer.

### 3.2 License-Audited Audio & Music Stack
> **Critical Licensing Guardrail**: Do **NOT** install `ChordSheetJS` (GPL-2.0), `@chordproject/parser` (AGPL-3.0), `pitchfinder` (GPL-3.0), `essentia.js` (AGPL-3.0), `soundtouchjs` / `soundtouch-ts` (LGPL-2.1), or `rubberband` WASM (GPL), as copyleft licenses restrict future proprietary/App Store distribution. Use strictly permissive (**MIT / Apache-2.0 / 0BSD**) libraries below:

| Capability | Selected Library / Approach | Version & License | Rationale |
| :--- | :--- | :--- | :--- |
| **Pitch Detection (Tuner)** | **`pitchy`** + custom `AudioWorkletProcessor` | `4.1.0` · **0BSD** ([GitHub](https://github.com/ianprime0509/pitchy), [NPM](https://www.npmjs.com/package/pitchy)) | Pure JS/ESM McLeod Pitch Method (MPM); returns `[pitchHz, clarity]`; runs cleanly in `AudioWorklet` with zero WASM glue. |
| **Chord & Note Audio Playback / Jam Band** | **`smplr`** + **Karplus-Strong** fallback | `1.2.1` · **MIT** ([GitHub](https://github.com/danigb/smplr)) | Lightweight TS Web Audio sampler (`Smolken` double bass, `DrumMachine`, `ElectricPiano`, `Soundfont`, built-in `Sequencer`) with `CacheStorage` caching + Karplus-Strong zero-network fallback ([Varun Godham](https://varungodham.com/making-of/guitar/)). |
| **Precision Metronome** | Custom **Two-Clock Lookahead Scheduler** + **Web Worker** | In-house · **MIT** ([web.dev](https://web.dev/articles/audio-scheduling)) | `25 ms` Web Worker ticker + `100 ms` `AudioContext.currentTime` lookahead + `requestAnimationFrame` visual sync avoids main-thread jitter and background-tab throttling. |
| **Chord Diagrams** | **`svguitar`** + **`@tombatossals/chords-db`** | `2.11.0` · **MIT** ([svguitar](https://github.com/omnibrain/svguitar), [chords-db](https://github.com/tombatossals/chords-db)) | Native 4-string (Ukulele) & 6-string (Guitar) SVG rendering, built-in `leftHanded` mode, barres, and SSR-safe `toSvg()`. |
| **Music Theory & Scales** | **`tonal`** | `6.5.1+` · **MIT** ([NPM](https://www.npmjs.com/package/tonal)) | Intervals, chord spelling, transposition, scale notes, walking-bass generation, and fretboard note calculation. |
| **Full-Neck Fretboard** | Custom **Memoized React + SVG** component | In-house · **MIT** | Full TypeScript control over 4/6 strings, capo overlay, scale-degree & live chord-tone highlighting, and left-handed mirroring. |
| **Song Sheet Parser** | Custom **ChordPro Parser & Transposer** (`src/core/chordpro/`) | In-house · **MIT** | ~150 lines of pure TS parsing `{title}`, `{artist}`, `{bpm}`, `{capo}`, `{tuning}`, `{section}`, and inline `[Am]` chord tokens; avoids GPL/AGPL parsers. |
| **TAB / Notation Snippets** | **`vexflow`** | `5.11.0` · **MIT** ([VexFlow](https://github.com/vexflow)) | Renders short 4-line ukulele and 6-line guitar TAB/rhythm exercises cleanly in SVG. |
| **V2 Onset & Chromagram DSP** | **`fft.js`** inside `AudioWorkletProcessor` | `4.0.4` · **MIT** ([GitHub](https://github.com/indutny/fft.js/)) | Zero-dependency radix-4/2 FFT for muted-string HFC/Spectral Flux onset detection and 4096-pt open-chord chromagram template matching. |
| **V2 Spaced Repetition (SRS)** | **`ts-fsrs`** (client-side or Node-compatible `5.x`/`6.x`) | `5.x / 6.0.0` · **MIT** ([NPM](https://www.npmjs.com/package/ts-fsrs)) | FSRS scheduling + `forgettingCurve()` cutting review volume ~20–30% vs. SM-2 (*note: `v6.0.0` requires Node ≥24 if run server-side; run client-side or pin `v5.x` on Node 22*). |
| **V2.5 Post-Take Audio-to-MIDI** | **`@spotify/basic-pitch`** (Web Worker) | `1.0.1` · **Apache-2.0** ([NPM](https://www.npmjs.com/package/@spotify/basic-pitch)) | Multipitch transcription for recorded solos/arpeggios (~2.2 MB total with TFJS; async post-take grading, never blocking live UI). |
| **V2.5 Local MP3 Slow-Down** | **`signalsmith-stretch`** (`AudioWorklet`) | Latest · **MIT** ([Site](https://signalsmith-audio.co.uk/code/stretch/)) | Pitch-preserving client-side time-stretch for user-selected local MP3/WAV tracks ($0 server cost, replaces LGPL/GPL stretchers). |

### 3.3 Directory Structure (Portable Core)
```text
FirstFret/
├── prisma/
│   ├── schema.prisma              # Database schema (Users, Sessions, Curriculum, Progress)
│   └── seed.ts                    # Seed 3-tier Guitar & Ukulele curriculum + starter songs
├── public/
│   ├── worklets/
│   │   └── pitch-processor.js     # AudioWorkletProcessor (ring buffer + pitchy MPM)
│   ├── workers/
│   │   └── metronome-worker.js    # 25ms background-safe lookahead ticker
│   └── samples/                   # Self-hosted acoustic guitar & ukulele audio samples
├── src/
│   ├── core/                      # PURE TypeScript (Zero DOM/React imports -> mobile portable)
│   │   ├── dsp/                   # Pitch detection helpers, cent math, clarity gate, RMS gate
│   │   ├── tunings/               # Exact Guitar & Ukulele tuning definitions & octave safety
│   │   ├── chordpro/              # ChordPro parser, transposer, capo calculator
│   │   ├── curriculum/            # 3-tier skill graph, adaptive routine generator
│   │   └── metronome/             # Lookahead scheduling math & groove patterns
│   ├── lib/
│   │   ├── auth.ts                # Password hashing (bcryptjs/scrypt), session token & cookie helpers
│   │   └── storage.ts             # Supabase Storage adapter (images, audio samples, lesson videos)
├── .env.example                   # DATABASE_URL, DIRECT_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
│   ├── audio/                     # Web Audio API adapters (AudioContext manager, smplr, Karplus-Strong)
│   ├── app/                       # Next.js App Router pages & API route handlers
│   ├── components/                # UI components (Tuner, Fretboard, ChordCard, SongPlayer, PracticeRunner)
│   └── tests/
│       ├── unit/                  # Vitest unit tests (DSP, Auth, ChordPro, Curriculum, OfflineAudioContext)
│       └── e2e/                   # Playwright E2E tests + synthetic .wav audio fixtures
├── PRD.md                       # Master product & engineering specification
└── ITERATION_LOG.md             # Chronological log of every AI coding iteration
```

---

## 4. Authentication, Onboarding & User Settings

### 4.1 Email & Password-Only Authentication
- **Guest Access**: Unauthenticated visitors can open the **Landing Page**, try the **Guitar/Ukulele Tuner**, and browse the **Chord Library** without friction. Attempting to start a Daily Practice Routine, save a lesson, or log an OMC score triggers a clean modal: *"Create a free account to save your progress — 100% free forever."*
- **Sign-Up Flow (`/signup`)**:
  - Fields: **Display Name** (optional, max 60 chars), **Email Address** (normalized to lowercase & trimmed, RFC-valid format), **Password** (minimum 8 characters, at least 1 letter and 1 number, show/hide toggle), and **Confirm Password**.
  - On submit: hashes password with `bcryptjs` (cost `12`) or `crypto.scrypt` + random 16-byte salt, creates `User` + default `UserSettings`, generates a cryptographically random 32-byte session token (stored as SHA-256 hash in `Session`), sets HTTP-only cookie `ff_session`, and redirects to `/onboarding`.
  - Duplicate email returns `409 Conflict` with clear inline message: *"An account with this email already exists. Try logging in instead."*
- **Login Flow (`/login`)**:
  - Fields: **Email Address** and **Password**.
  - Uses constant-time password verification. On invalid credentials, always returns `401 Unauthorized` with a generic message (*"Invalid email or password"*) to prevent account enumeration.
  - Rate limit login attempts (e.g., max 10 failed attempts per IP/email per 15 minutes).
- **Logout & Session Security**:
  - `POST /api/auth/logout` deletes the `Session` row from PostgreSQL and clears the `ff_session` cookie.
  - Settings page includes a **"Change Password"** form (requires current password + new password, invalidates other sessions).

### 4.2 Onboarding Flow (First Signup Only, < 60 Seconds)
1. **Step 1 — Choose Primary Instrument**:
   - **Guitar** (Acoustic or Electric — used for tailored tips, e.g., acoustic finger-strength tips vs. electric amp/muting tips).
   - **Ukulele** — requires selecting Ukulele Tuning Type: **Standard High-G Re-entrant (`G4-C4-E4-A4`)** [Default], **Low-G (`G3-C4-E4-A4`)**, or **Baritone (`D3-G3-B3-E4`)**.
2. **Step 2 — Playing Hand**:
   - **Right-Handed** (fretting with left hand) or **Left-Handed** (fretting with right hand — globally mirrors all `svguitar` diagrams, full-neck fretboards, and strumming diagrams).
3. **Step 3 — Starting Level**:
   - Direct selection: **Beginner**, **Intermediate**, or **Advanced** (all 3 tiers remain freely accessible at any time; this only sets the default track).
   - Optional **"Not sure? Take a 2-Minute Skill Check"** interactive diagnostic: 5 quick self-check + audio/chord-recognition questions (e.g., *"Can you switch cleanly between G, C, and D at 60 BPM?"*, *"Can you play an F or B♭ barre chord cleanly?"*, *"Can you improvise using pentatonic/major scale shapes?"*) that recommends a starting tier.

### 4.3 Global Settings & Persistence
- **Top-Bar Instrument Switcher**: One-click switch between **Guitar** and **Ukulele**. Each instrument maintains an independent `InstrumentProfile` (level, known chords, active tuning, completed lessons, skill mastery).
- **Theme**: **Dark Mode** default (optimized for the 7:00–8:00 PM practice peak) with Light Mode toggle.
- **No-Mic / Play-Along Toggle**: Global setting to disable microphone scoring in exercises/songs (still enabled in Tuner).
- **Audio Calibration Offset**: Slider from `-200 ms` to `+200 ms` (default `0 ms`), plus an automatic banner warning when Bluetooth audio output is suspected or latency is high (since wired headphones/USB interfaces yield **85–87%** note hit rates vs. **83%** on Bluetooth ([Gibson App Guitar Learning Report 2026](https://www.gibson.app/guitar-practice-statistics))).

---

## 5. Detailed Feature Specifications

### Feature F1: Precision Guitar & Ukulele Tuner

#### 5.1.1 Modes & Capabilities
1. **Auto-Detect Mode (Default)**: Automatically identifies the closest open string in the selected tuning preset as the user plucks.
2. **Manual / Ear-Training Mode**: User taps a string peg button (e.g., `G4` or `E2`) to play a realistic reference tone (`smplr` or Karplus-Strong fallback) and tune by ear or lock the visual meter to that single string.
3. **Pro Chromatic Mode**: Detects any pitch in `65 Hz – 1200 Hz`, displaying nearest 12-TET note name, octave, exact detected frequency (`Hz`), and cent deviation (`-50` to `+50 cents`).
4. **Ukulele Pre-Session Tuning Nudge**: Because nylon/fluorocarbon ukulele strings stretch rapidly ([Timespent](https://timespent.so/blog/how-long-to-learn-ukulele/)), starting a Ukulele practice session shows a quick 1-click **"Quick Tune (30s)"** prompt (dismissible).

#### 5.1.2 Exact Supported Tuning Presets (A4 = 440.00 Hz, 12-TET)
Implement these exact frequencies in `src/core/tunings/presets.ts`:

| Instrument | Preset ID | Display Name | Strings (Thickest → Thinnest) & Exact Target Frequencies (Hz) |
| :--- | :--- | :--- | :--- |
| **Guitar** | `guitar-standard` | Standard (EADGBE) | 6:`E2` (82.41), 5:`A2` (110.00), 4:`D3` (146.83), 3:`G3` (196.00), 2:`B3` (246.94), 1:`E4` (329.63) ([Ultimate Guitar](https://www.ultimate-guitar.com/tools/tuner)) |
| **Guitar** | `guitar-drop-d` | Drop D (DADGBE) | 6:`D2` (73.42), 5:`A2` (110.00), 4:`D3` (146.83), 3:`G3` (196.00), 2:`B3` (246.94), 1:`E4` (329.63) ([GuitarTuner.io](https://guitartuner.io/tuning/drop-d)) |
| **Guitar** | `guitar-eb` | Half-Step Down (E♭) | 6:`Eb2` (77.78), 5:`Ab2` (103.83), 4:`Db3` (138.59), 3:`Gb3` (185.00), 2:`Bb3` (233.08), 1:`Eb4` (311.13) ([Gibson App](https://www.gibson.app/guitar-tuner/half-step-down)) |
| **Guitar** | `guitar-dadgad` | DADGAD | 6:`D2` (73.42), 5:`A2` (110.00), 4:`D3` (146.83), 3:`G3` (196.00), 2:`A3` (220.00), 1:`D4` (293.66) ([OnlineTuner.org](https://onlinetuner.org/guitar-tuner/dadgad)) |
| **Ukulele** | `uke-standard` | Standard High-G (Re-entrant) | 4:`G4` (392.00), 3:`C4` (261.63), 2:`E4` (329.63), 1:`A4` (440.00) ([Pitch-Detector](https://pitch-detector.com/ukulele-tuner)) |
| **Ukulele** | `uke-low-g` | Low-G (Linear) | 4:`G3` (196.00), 3:`C4` (261.63), 2:`E4` (329.63), 1:`A4` (440.00) ([UkuleleTuner.io](https://ukuleletuner.io/ukulele-string-notes)) |
| **Ukulele** | `uke-baritone` | Baritone (DGBE) | 4:`D3` (146.83), 3:`G3` (196.00), 2:`B3` (246.94), 1:`E4` (329.63) ([Songtive](https://www.songtive.com/en/tunings/ukulele)) |

#### 5.1.3 DSP & Web Audio Technical Specification
1. **Microphone Capture**:
   ```ts
   navigator.mediaDevices.getUserMedia({
     audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
   });
   ```
   Never connect the mic `MediaStreamAudioSourceNode` to `audioContext.destination`. On unmount or stop, call `track.stop()` on all tracks and `audioContext.close()` ([Detect BPM from Microphone](https://www.realtime-bpm-analyzer.com/guide/bpm-from-microphone)).
2. **Pre-Filtering**: Route mic stream through a `BiquadFilterNode` (`type: "highpass"`, `frequency: 60` Hz) to remove room rumble and handling thumps.
3. **AudioWorklet Ring Buffer**: `AudioWorkletProcessor.process()` receives 128-sample blocks ([MDN AudioWorkletProcessor](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor)). Accumulate samples into a **4096-sample circular ring buffer** (ensuring >6 full cycles even for Drop D `D2` at 73.42 Hz on 48 kHz sample rates) and run analysis every 512 samples (~10.6 ms hop).
4. **Noise Floor & Clarity Gating**:
   - Compute frame `RMS = Math.sqrt(sum(x_i^2) / N)`. Ignore frames where `RMS < 0.015`.
   - Run `pitchy` (`PitchDetector.forFloat32Array(4096)`) to obtain `[frequencyHz, clarity]`.
   - Discard `frequencyHz < 65` or `frequencyHz > 1200`.
   - Apply frequency-dependent **sliding clarity gate** (mitigating high-frequency MPM clarity drop) ([Fretiq - arXiv](https://arxiv.org/pdf/2607.18303)):
     - `< 200 Hz`: require `clarity >= 0.90`
     - `200 – 500 Hz`: require `clarity >= 0.86`
     - `500 – 800 Hz`: require `clarity >= 0.80`
     - `> 800 Hz`: require `clarity >= 0.72`
5. **Smoothing & Cent Math**:
   - Apply a **5-frame median filter** on detected `frequencyHz` to reject pluck-attack transient spikes; hold last valid reading for `400 ms` during string decay.
   - Cent deviation formula: `cents = 1200 * Math.log2(frequencyHz / targetHz)`.
   - **In-Tune Lock**: When `|cents| <= 5` continuously for `600 ms`, flash the string indicator green, play a subtle optional chime, and mark that string "Tuned" in the headstock UI.
6. **Beginner UX & Octave Safety Guardrail**:
   - Display plain-English peg instructions: `cents < -5` → **"Too Low — Tune Up (Tighten)"**; `cents > +5` → **"Too High — Tune Down (Loosen)"**; `|cents| <= 5` → **"In Tune!"**.
   - **Ukulele High-G / Low-G Octave Warning**: If preset is `uke-standard` (G4 = 392 Hz) and the user plays near G3 (~196 Hz ± 100 cents), display a warning: *"Detected Low-G (G3). If you have a standard High-G ukulele, tighten carefully to G4 — or switch preset to Low-G."* Conversely, if preset is `uke-low-g` and G4 is detected, warn the user so they do not over-tighten or snap a string ([Cursa](https://cursa.app/en/article/high-g-or-low-g-why-the-ukuleles-fourth-string-breaks-the-rules)).

#### 5.1.4 Acceptance Criteria (F1)
- [ ] Pure TS DSP detector identifies all 13 open-string frequencies (73.42 Hz–440.00 Hz) within **±1.5 cents** on synthetic sine and harmonic-rich signals (including signals where the 2nd harmonic amplitude is 1.5x the fundamental).
- [ ] Silence / low-level white noise (`RMS < 0.015`) produces zero false pitch lock-ons.
- [ ] Switching between Guitar and Ukulele updates the headstock SVG (6 pegs vs. 4 pegs), tuning presets, and reference audio pitches.
- [ ] Stopping the tuner or navigating away releases the microphone cleanly (no active OS mic indicator).
- [ ] Denied microphone permission displays a friendly recovery UI with Manual Ear-Tuning mode still fully usable.

---

### Feature F2: Three-Tier Curriculum & Structured Lesson Engine

#### 5.2.1 Curriculum Architecture
Both **Guitar** and **Ukulele** have **3 Difficulty Tiers** (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`). Each tier contains **Modules** (3–5 modules per tier), and each module contains **Lessons** (3–5 lessons per module). All tiers are unlocked for exploration, with a clear **"Recommended Next Lesson"** path on the dashboard.

#### 5.2.2 Guitar 3-Tier Seed Curriculum
Synthesized from JustinGuitar Grades 1–7, Fender Play, and Gibson App chord-difficulty telemetry ([JustinGuitar Site Map](https://www.justinguitar.com/site-map-and-lesson-structure), [Gibson Chords Ranked](https://www.gibson.app/guitar-chords-ranked)):

| Tier | Modules & Core Chords | Rhythm, Scales & Techniques | Milestone Songs / Drills |
| :--- | :--- | :--- | :--- |
| **Beginner** | **M1: First Chords & Posture**: Anatomy, holding pick, 1-finger G (`xx0003`), `Em`, `A`, `D`.<br>**M2: Core Open Chords**: `G`, `C`, `Am`, `E`, `Dm`, Anchor Fingers.<br>**M3: Strumming & 7th/Sus Chords**: `A7`, `D7`, `E7`, `Cadd9`, `Dsus4`, `Asus2`, `Fmaj7`, Small F (`xx3211`), Power Chords (`E5, A5, D5`). | Quarter/8th-note strumming, **"THE Pattern"** (`D-DU-UDU`), 6/8 time, Capo usage, Open C Major Scale, 1st-position Minor Pentatonic, Alternate Picking, Palm Muting, Hammer-ons/Pull-offs. | **OMC Drills**: `A↔D`, `E↔A`, `G↔C`, `D↔G` (target 30+ changes/min).<br>**Songs**: 2-chord & 3-chord public-domain/original campfire arrangements + chord-filtered classics (*Knockin' On Heaven's Door*, *Brown Eyed Girl*, *Wonderwall* progressions). |
| **Intermediate** | **M1: Movable Barre Chords**: Full E-shape (`F`, `G`, `Bm`) & A-shape (`B`, `C#m`) barres.<br>**M2: CAGED Fretboard**: Connecting all 5 chord & Major Scale positions.<br>**M3: Blues, Funk & Fingerstyle**: Dominant 7th/maj7/m7 voicings, 12-Bar Blues, Travis picking. | 16th-note syncopated strumming, String Bends (half/whole-step), Slides, Vibrato, 5 Minor Pentatonic positions, Chord-Tone Targeting, Interval Ear Training. | **Drills**: Barre-to-Open OMC (`F↔C`, `Bm↔G`), 12-Bar Blues turnaround @ 90 BPM.<br>**Songs**: Blues shuffle tracks, classic rock riff grooves, folk fingerstyle ballads. |
| **Advanced** | **M1: Extended & Jazz Harmony**: 9ths, 11ths, 13ths, altered dominants, `II–V–I` progressions.<br>**M2: Modes & Arpeggios**: Dorian, Mixolydian, playing the changes.<br>**M3: Chord-Melody & Improvisation**: Walking bass + comping, Hendrix/Mayfield rhythm fills. | Odd time signatures (`5/4`, `7/8`), Sweep/Hybrid picking, Solo transcription by ear, Arranging chord-melody pieces. | **Drills**: Arpeggio targeting over `II–V–I` backing track, Ear Transcription challenge.<br>**Songs**: Jazz standard comping + walking bass etudes, advanced fingerstyle arrangements. |

#### 5.2.3 Ukulele 3-Tier Seed Curriculum
Synthesized from JustinGuitar Ukulele, LCME/Prism Ukulele Roadmap, and Ukulele Tricks ([JustinGuitar Ukulele](https://www.justinguitar.com/modules/ukulele-beginner-course), [Timespent](https://timespent.so/blog/how-long-to-learn-ukulele/), [Ukulele Warrior](https://ukulelewarrior.com/campanella)):

| Tier | Modules & Core Chords | Rhythm, Scales & Techniques | Milestone Songs / Drills |
| :--- | :--- | :--- | :--- |
| **Beginner** | **M1: Day-1 Four Chords**: Forearm posture, index/thumb strumming (no pick), `C` (`0003`), `Am` (`2000`), `F` (`2010`), `G7` (`0212`).<br>**M2: Essential Open Chords**: `G` (`0232`), `D`, `Em`, `A`, `Dm`, `E7`, `A7`, `D7`.<br>**M3: Rhythm & First Fingerstyle**: 3/4 waltz, intro thumb+2-finger arpeggios, singing while strumming. | Downstrums, `D-U-D-U`, **Island Strum** (`D-D-U-U-D-U`), 2 & 4 Backbeat, reading 4-line Ukulele TAB, Open C Major Scale, fretboard notes. | **OMC Drills**: `C↔Am`, `C↔F`, `F↔G7`, `C↔G` (target 35+ changes/min).<br>**Songs**: 3–4 chord Island Strum progressions (*Riptide*, *Hallelujah*, *Jolene* chord structures, public-domain folk songs). |
| **Intermediate** | **M1: Partial & Full Barres**: `B♭` (`3211`) partial barre, `Bm`, `B`, `F#m` full barres.<br>**M2: Movable Shapes & Blues**: Up-the-neck movable voicings, `maj7`/`m7`, 12-Bar Blues on Ukulele.<br>**M3: Percussive Strumming & Fingerpicking**: Chucking/Chunking, split strokes, triplet strums. | **Chucking** (`D-D-Chuck-U-D-U`), Hammer-ons, Pull-offs, Slides, Pentatonic scales across neck, High-G vs. Low-G transposition awareness. | **Drills**: `F↔B♭` OMC, Chucking rhythm lock @ 100 BPM, 12-Bar Blues play-along.<br>**Songs**: Pop syncopated chucking songs, intermediate fingerpicked ballads. |
| **Advanced** | **M1: Extended Jazz Voicings**: 9ths, 13ths, dim, aug, close-voiced inversions across 12+ frets.<br>**M2: Campanella & Clawhammer**: High-G Campanella ("bell-like" cross-string scales) & Clawhammer uke.<br>**M3: Solo Chord-Melody**: Harmonizing melodies on A/E strings + Low-G counterpoint. | Full-fretboard modes, Natural & Artificial Harmonics, Dynamic solo arranging, Ear training. | **Drills**: Campanella scale etude (tagged `High-G`), Low-G walking bassline etude (tagged `Low-G`).<br>**Songs**: Solo chord-melody folk & jazz arrangements. |

#### 5.2.4 Lesson Player Anatomy
Every lesson page (`/learn/[instrument]/[lessonId]`) renders a focused, step-by-step interactive view:
1. **Header**: Breadcrumb (`Ukulele > Beginner > M1`), estimated duration (`6 min`), completion badge.
2. **Core Concept & Interactive Visuals**: Concise text explanation + interactive `svguitar` chord cards (click to hear strummed/arpeggiated audio) + interactive fretboard or `vexflow` TAB snippet.
3. **Common Pitfalls / Troubleshooting Accordion**: Beginner-critical tips (e.g., *"String buzzing? Roll your finger closer to the metal fret wire, curl your knuckles, and keep your thumb behind the neck"*).
4. **Embedded Practice Drill**: Direct launch button into the lesson's paired drill (e.g., `One-Minute Changes: C ↔ F` or `Island Strum @ 75 BPM`).
5. **Completion Action**: **"Mark Lesson Complete"** button (updates `UserLessonProgress`, unlocks newly learned chords in `KnownChord`, and recalculates "Songs I Can Play").

---

### Feature F3: Daily Practice Engine & Guided Drills ("Practice Assistant")

Designed to solve the **45% lack-of-progress** and **44% life-got-in-the-way** dropout drivers ([Gibson App Guitar Learning Report 2026](https://www.gibson.app/guitar-practice-statistics)).

#### 5.3.1 Auto-Generated Daily Practice Routine
- On the Dashboard (`/dashboard`), users see **"Today's Practice (15 min)"** — dynamically assembled from their `InstrumentProfile` (Instrument + Tier + Weakest Skills):
  1. **Quick Tune & Warmup (2 min)**: Tuner check + 1-minute chromatic/spider dexterity drill synced to metronome.
  2. **Chord Mastery Drill (4 min)**: **One-Minute Changes (OMC)** targeting the user's lowest-scoring active chord pair (e.g., `F ↔ D` or `C ↔ G`).
  3. **Rhythm / Technique Focus (4 min)**: Active tier strumming pattern (e.g., Guitar `D-DU-UDU` or Ukulele `Island Strum` / `Chuck`) or scale runner.
  4. **Song Application (5 min)**: Recommended song from the library matching the user's known chords.
- Users can customize routine duration (`10 min`, `15 min`, `20 min`, `30 min`) or swap any block.
- **Session Runner**: Full-screen distraction-free timer with Play/Pause, built-in metronome controls, and automatic transition between blocks. Completing a session logs a `PracticeSession`, increments the **Daily Streak**, and displays a concise post-session debrief (*"+4 changes/min on G↔C — new personal best!"*).
- **Streak Freeze**: Users automatically earn 1 **Rest Day Shield** per 5 practice days so missing a single busy day doesn't reset their streak to zero.

#### 5.3.2 Built-in High-Impact Beginner Drills
1. **One-Minute Changes (OMC) & Perfect Fast Changes**:
   - Select 2 to 4 chords (auto-populated from current module or custom).
   - 60-second countdown timer + huge side-by-side `svguitar` diagrams (respecting Left-Handed mode).
   - **Counting Mode**: Spacebar / Tap-to-Count button (plus optional metronome beat-paced auto-advance for *Perfect Fast Changes* where the user plays cleanly on Beat 1 of every bar).
   - Saves score to `DrillRecord` and renders a trend sparkline (Target badge: `30+` = Bronze, `50+` = Silver, `60+` = Gold).
2. **Chord Perfect (Buzz & Mute Isolator)**:
   - Displays a single chord diagram and highlights strings one by one (6→1 or 4→1) at a slow tempo (`50 BPM`), playing each expected string note via `smplr` so the user plucks each string individually to hear and fix muted/buzzing strings.
   - Optional Mic Verification: Checks each plucked single string against the exact fretted pitch via `pitchy`!
3. **Spider / Dexterity Warmup & Scale Runner**:
   - Animated full-neck SVG fretboard highlighting fret-by-fret finger positions (`1-2-3-4` spider walk or C Major / Minor Pentatonic scale) synchronized to the precision Web Worker metronome (`50–160 BPM`).

---

### Feature F4: Interactive Chord & Scale Library + Full-Neck Fretboard

- **Chord Explorer (`/chords`)**:
  - Searchable & filterable by Instrument (Guitar / Ukulele + Tuning), Root Note (`C`–`B`), and Quality (`Major`, `Minor`, `7`, `maj7`, `m7`, `sus2`, `sus4`, `dim`, `5`/Power).
  - Powered by `@tombatossals/chords-db` + `svguitar`.
  - **Multiple Voicings Carousel**: Cycle through open and up-the-neck barre positions.
  - **Interactive Audio**: **"Strum"** button (plays staggered 35ms chord arpeggio) and **"Arpeggiate"** button (plays each string cleanly 350ms apart) via `smplr` / Karplus-Strong, strictly honoring **High-G re-entrant** vs. **Low-G** vs. **Baritone** octaves!
  - **Baritone & Guitar Mute Markers**: Clearly renders `X` on muted strings and `O` on open strings.
  - **"I Know This Chord" Toggle**: Persists to `KnownChord` table and immediately updates the user's playable song count.
- **Interactive Scale & Fretboard Visualizer (`/fretboard`)**:
  - Full 15-fret interactive SVG neck (6 strings for Guitar, 4 for Ukulele).
  - Select Root + Scale (`Major`, `Natural Minor`, `Minor Pentatonic`, `Major Pentatonic`, `Blues`, `Dorian`, `Mixolydian`).
  - Toggle display between **Note Names** (`C, D, E`), **Scale Degrees** (`1, ♭3, 4, 5, ♭7`), and **CAGED Position Highlighting**.
  - Click any fret on the SVG to hear that exact pitch.
  - **Virtual Capo Slider**: Shifts nut position (Frets 0–9) and recalculates displayed sounding chord names via `tonal`.

---

### Feature F5: Practice Songs & Interactive Play-Along Player

- **Song Library (`/songs`)**:
  - Filter by **Instrument** (`Guitar`, `Ukulele`), **Ukulele Tuning Tag** (`High-G`, `Low-G`, `Baritone`), **Difficulty Tier** (`Beginner`, `Intermediate`, `Advanced`), **Genre**, and the killer beginner filter: **"Playable With My Known Chords"** (shows exact matches + "1 Chord Away" unlockable songs!).
  - **Seed Content**: Ship at least **18 seeded public-domain & original-arrangement practice songs** (3 per tier × 3 tiers × 2 instruments) written in FirstFret's **ChordPro** format so every difficulty level is immediately usable and testable out of the box, plus a **"Custom ChordPro Importer"** allowing users to paste their own ChordPro sheets into their private library.
- **Interactive Song Player (`/songs/[songId]`)**:
  - **Dual Mode**:
    - **Play-Along Mode (Default, No-Mic)**: Smoothly auto-scrolling chord & lyric/beat grid synchronized to the Web Worker audio clock, with upcoming chord preview badges.
    - **Practice / Wait-To-Play Mode**: Pauses beat progression or slows down automatically for difficult sections.
  - **Tempo Control (Slow-Downer)**: Slider from **25% to 125%** in **5% increments** (e.g., `0.25x` to `1.25x` of song BPM), updating metronome/backing groove and scroll speed seamlessly without pitch shift.
  - **Draggable A-B Section Looper**: Click any two bars/sections (e.g., `Chorus Bars 1–4`) to loop continuously with an automatic **1-bar count-in** before each loop repeat ([Yousician Support](https://support.yousician.com/hc/en-us/articles/201558362-Practice-and-Play-modes-in-guitar)).
  - **Synchronized Strumming Pattern Bar**: Visual beat strip (`1 & 2 & 3 & 4 &`) with animated directional arrows (`↓` Down, `↑` Up, `×` Chuck/Mute, `—` Rest) locked to `requestAnimationFrame` + `AudioContext.currentTime`.
  - **Transpose & Virtual Capo**: Shift song key `-6` to `+6` semitones in real time via `src/core/chordpro/transpose.ts` and dynamically re-render all chord cards.

---

### Feature F6: Precision Metronome & Rhythm Trainer

- **Engine**: Chris Wilson Two-Clock Lookahead Pattern ([web.dev](https://web.dev/articles/audio-scheduling)):
  - Web Worker (`public/workers/metronome-worker.js`) posts a tick every **`25 ms`** (immune to Chrome/Safari background-tab throttling).
  - Main thread audio scheduler checks `while (nextNoteTime < audioContext.currentTime + 0.100)` (`100 ms` lookahead) and schedules exact Web Audio oscillator/sample clicks at `nextNoteTime`.
  - Pushes `{ beatIndex, subBeatIndex, time }` into a ring queue consumed by `requestAnimationFrame` for zero-drift visual LED/pendulum flashes.
- **Controls**:
  - BPM `40 – 220` (slider, `+/-` buttons, **Tap Tempo** averaging last 4 taps).
  - Time Signatures: `4/4`, `3/4`, `6/8`, `2/4`.
  - Subdivisions: Quarter, 8th, Triplet, 16th.
  - **Synthesized Backing Drum Grooves** (Web Audio noise/sine kick, snare, hi-hat): `Click Only`, `Basic Rock`, `Acoustic Folk`, `Blues Shuffle`, `Island / Ukulele Groove`.
- **Availability**: Accessible both as a standalone drawer/dock widget from any page and embedded inside Practice Routines and Song Player.

---

### Feature F7: Ear Training Micro-Drills

- Accessible via `/ear-training` and embedded in Intermediate/Advanced lessons:
  1. **Chord Quality Quiz**: Plays a random chord via `smplr`/Karplus-Strong; user identifies `Major`, `Minor`, `Dominant 7th`, or `Major 7th`.
  2. **Interval Recognition**: Plays two sequential (melodic) or simultaneous (harmonic) notes on the user's selected instrument; user identifies the interval (starts with Unison, Octave, 5th, 4th for Beginners; expands to all 12 intervals for Intermediate/Advanced).
  3. **Tune-By-Ear Challenge**: Plays a reference open string and a slightly detuned string (`±15 to ±40 cents`); user guesses "Higher (Sharp)" or "Lower (Flat)" to build pitch intuition.

---

## 6. Database Schema & API Contract

### 6.1 Prisma Schema (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL") // Supabase Transaction Pooler (port 6543, ?pgbouncer=true)
  directUrl = env("DIRECT_URL")   // Supabase Direct/Session URL (port 5432) for Prisma migrations
}

enum InstrumentType {
  GUITAR
  UKULELE
}

enum DifficultyLevel {
  BEGINNER
  INTERMEDIATE
  ADVANCED
}

enum Handedness {
  RIGHT
  LEFT
}

enum UkuleleTuningType {
  HIGH_G
  LOW_G
  BARITONE
}

model User {
  id                 String              @id @default(cuid())
  email              String              @unique
  passwordHash       String              // bcrypt (cost 12) or scrypt salted hash
  name               String?
  createdAt          DateTime            @default(now())
  updatedAt          DateTime            @updatedAt
  sessions           Session[]
  settings           UserSettings?
  instrumentProfiles InstrumentProfile[]
  practiceSessions   PracticeSession[]
  drillRecords       DrillRecord[]
  earTrainingScores  EarTrainingScore[]
  customSongs        Song[]              @relation("UserCustomSongs")
}

model Session {
  id        String   @id @default(cuid())
  tokenHash String   @unique // SHA-256 hash of HTTP-only cookie token
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())

  @@index([userId])
}

model UserSettings {
  id                     String         @id @default(cuid())
  userId                 String         @unique
  user                   User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  activeInstrument       InstrumentType @default(GUITAR)
  handedness             Handedness     @default(RIGHT)
  theme                  String         @default("dark") // "dark" | "light"
  noMicMode              Boolean        @default(false)
  audioLatencyOffsetMs   Int            @default(0) // -200 to +200
  dailyGoalMinutes       Int            @default(15)
  onboardingCompleted    Boolean        @default(false)
  currentStreakDays      Int            @default(0)
  longestStreakDays      Int            @default(0)
  streakFreezeAvailable  Int            @default(1)
  lastPracticeDate       DateTime?
}

model InstrumentProfile {
  id              String             @id @default(cuid())
  userId          String
  user            User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  instrument      InstrumentType
  level           DifficultyLevel    @default(BEGINNER)
  activeTuningId  String             // e.g., "guitar-standard", "uke-standard"
  ukuleleType     UkuleleTuningType? // null for GUITAR
  guitarStyle     String?            // "acoustic" | "electric"
  lessonProgress  UserLessonProgress[]
  knownChords     KnownChord[]
  skillMasteries  SkillMastery[]
  songProgress    UserSongProgress[]

  @@unique([userId, instrument])
}

model Lesson {
  id               String               @id @default(cuid())
  slug             String               @unique
  instrument       InstrumentType
  level            DifficultyLevel
  moduleNumber     Int
  moduleTitle      String
  lessonOrder      Int
  title            String
  estimatedMinutes Int
  contentJson      Json                 // Structured blocks: text, chordIds, tabData, troubleshootingTips, pairedDrill
  teachesChords    String[]             // e.g., ["C", "Am", "F"]
  skillKey         String               // e.g., "uke_open_chords_m1"
  userProgress     UserLessonProgress[]
}

model UserLessonProgress {
  id                  String            @id @default(cuid())
  profileId           String
  profile             InstrumentProfile @relation(fields: [profileId], references: [id], onDelete: Cascade)
  lessonId            String
  lesson              Lesson            @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  completed           Boolean           @default(false)
  completedAt         DateTime?
  lastAccessedAt      DateTime          @default(now())

  @@unique([profileId, lessonId])
}

model KnownChord {
  id         String            @id @default(cuid())
  profileId  String
  profile    InstrumentProfile @relation(fields: [profileId], references: [id], onDelete: Cascade)
  chordName  String            // Canonical symbol e.g., "G", "Am", "Bb", "Fmaj7"
  learnedAt  DateTime          @default(now())

  @@unique([profileId, chordName])
}

model SkillMastery {
  id            String            @id @default(cuid())
  profileId     String
  profile       InstrumentProfile @relation(fields: [profileId], references: [id], onDelete: Cascade)
  skillKey      String            // e.g., "omc:G-C", "strum:island", "barre:Bb"
  displayName   String
  masteryScore  Int               @default(0) // 0 to 100
  bestMetric    Float?            // e.g., best changes/min or max clean BPM
  updatedAt     DateTime          @updatedAt

  @@unique([profileId, skillKey])
}

model PracticeSession {
  id              String         @id @default(cuid())
  userId          String
  user            User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  instrument      InstrumentType
  durationSeconds Int
  blocksCompleted Json           // Array of { type, title, durationSeconds, accuracyPct? }
  completedAt     DateTime       @default(now())
}

model DrillRecord {
  id          String         @id @default(cuid())
  userId      String
  user        User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  instrument  InstrumentType
  drillType   String         // "OMC" | "PERFECT_FAST" | "CHORD_PERFECT" | "SCALE_RUNNER"
  targetKey   String         // e.g., "G-C" or "c-major-scale"
  score       Int            // switches/min or clean notes hit
  bpm         Int?
  accuracyPct Float?
  recordedAt  DateTime       @default(now())
}

model Song {
  id               String             @id @default(cuid())
  slug             String             @unique
  title            String
  artist           String
  instrument       InstrumentType
  ukuleleType      UkuleleTuningType? // Tag High-G vs Low-G vs Baritone
  level            DifficultyLevel
  bpm              Int
  timeSignature    String             @default("4/4")
  tuningId         String
  capo             Int                @default(0)
  strummingPattern String             // e.g., "D-DU-UDU" or "D-D-Chuck-U-D-U"
  requiredChords   String[]
  chordProContent  String             @db.Text
  isPublic         Boolean            @default(true)
  createdByUserId  String?
  createdBy        User?              @relation("UserCustomSongs", fields: [createdByUserId], references: [id], onDelete: Cascade)
  userProgress     UserSongProgress[]
}

model UserSongProgress {
  id                String            @id @default(cuid())
  profileId         String
  profile           InstrumentProfile @relation(fields: [profileId], references: [id], onDelete: Cascade)
  songId            String
  song              Song              @relation(fields: [songId], references: [id], onDelete: Cascade)
  maxCleanTempoPct  Int               @default(50) // 25 to 125
  playCount         Int               @default(0)
  isFavorite        Boolean           @default(false)
  lastPlayedAt      DateTime          @default(now())

  @@unique([profileId, songId])
}

model EarTrainingScore {
  id          String         @id @default(cuid())
  userId      String
  user        User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  instrument  InstrumentType
  drillType   String         // "INTERVAL" | "CHORD_QUALITY" | "TUNE_BY_EAR"
  correct     Int
  total       Int
  recordedAt  DateTime       @default(now())
}
```

### 6.2 Core REST API Endpoints (Next.js App Router `/api/...`)
All protected routes verify the `ff_session` HTTP-only cookie against `Session` (checking `expiresAt > now()`) and return `401 Unauthorized` if unauthenticated.
- `POST /api/auth/signup` — Validates email & password, hashes password, creates `User` + `UserSettings` + `Session`, sets `ff_session` cookie.
- `POST /api/auth/login` — Verifies email & password hash, creates `Session`, sets `ff_session` cookie.
- `POST /api/auth/logout` — Deletes active `Session` and clears `ff_session` cookie.
- `POST /api/auth/change-password` — Verifies current password, updates `passwordHash`, revokes other sessions.
- `GET /api/me` — Returns `User` (excluding `passwordHash`), `UserSettings`, and both `InstrumentProfile`s.
- `PATCH /api/me/settings` — Updates active instrument, handedness, theme, latency offset, daily goal, or completes onboarding.
- `PATCH /api/me/profile/[instrument]` — Updates difficulty level, active tuning, or ukulele/guitar subtype.
- `GET /api/curriculum?instrument=GUITAR&level=BEGINNER` — Returns modules, lessons, and user completion state.
- `POST /api/lessons/[lessonId]/complete` — Marks lesson complete, adds `teachesChords` to `KnownChord`, updates `SkillMastery`.
- `GET /api/practice/daily?instrument=UKULELE` — Generates today's personalized 15–20 min routine based on level and lowest `SkillMastery` scores.
- `POST /api/practice/sessions` — Logs completed `PracticeSession` and updates streak (handling timezone-safe calendar days and Streak Freeze).
- `POST /api/drills/records` & `GET /api/drills/records?drillType=OMC&targetKey=G-C` — Saves and retrieves drill history + personal bests.
- `POST /api/chords/known` / `DELETE /api/chords/known/[chordName]` — Toggles known chords.
- `GET /api/songs?instrument=UKULELE&playableOnly=true&level=BEGINNER` — Returns filtered songs (computing exact playable matches and "1 Chord Away" matches against `KnownChord`).
- `POST /api/songs/custom` — Validates and saves a user-pasted ChordPro song to their private library.

---

## 7. Non-Functional Requirements & Edge Cases

1. **Browser Audio Lifecycle (iOS Safari & Desktop)**:
   - `AudioContext` must be lazily initialized or resumed (`await audioContext.resume()`) strictly inside a synchronous user-gesture handler (`onClick` / `onTouchStart`) ([Detect BPM from Microphone](https://www.realtime-bpm-analyzer.com/guide/bpm-from-microphone)).
   - Secure context check: If `!window.isSecureContext` or `!navigator.mediaDevices`, show a clear fallback message (HTTPS required for microphone) while keeping Manual Ear-Tuning and Metronome active.
2. **Sample & Media Hosting (Supabase Storage + Caching)**:
   - Host acoustic guitar and ukulele audio samples, lesson images, and lesson videos in **Supabase Storage** buckets (`audio-samples`, `images`, `lesson-videos`) via `src/lib/storage.ts` with immutable CDN cache headers (`max-age=31536000`), and enable `smplr` browser `CacheStorage` caching to avoid GitHub Pages rate limits and minimize egress ([danigb/smplr](https://github.com/danigb/smplr)). Fall back to Karplus-Strong synthesis if sample loading fails or offline.
   - *Scale-Out Note*: If long-form HD lesson video egress approaches Supabase Free-tier bandwidth limits, swap `src/lib/storage.ts` video URLs to Cloudflare R2 (zero egress fees) or unlisted YouTube embeds without modifying UI components.
3. **Performance Targets**:
   - Tuner pitch-update visual latency: **< 60 ms** from audio frame capture to needle render.
   - Metronome click scheduling jitter: **< 2 ms** (verified via `OfflineAudioContext`).
   - Initial page load (LCP): **< 2.0s** on 4G mobile; lazy-load `vexflow` and audio samples only on routes that need them.
4. **Accessibility & Ergonomics**:
   - WCAG 2.1 AA color contrast in both Dark and Light modes; never rely on color alone in the Tuner (pair red/green with directional arrows and text labels `"Tune Up"` / `"In Tune"`).
   - Keyboard shortcuts in Song Player & Practice Runner (`Space` = Play/Pause, `[` / `]` = Tempo -/+ 5%, `L` = Toggle A-B Loop) so players with hands on their instrument can tap with minimal disruption.
5. **Responsive Multi-Device UI (Phone, iPad & Laptop)**:
   - **Target Breakpoints & Viewports**:
     - **Phone (Mobile)**: `360px – 767px` (tested at `390×844` iPhone & `360×800` Android portrait/landscape).
     - **iPad / Tablet**: `768px – 1199px` (tested at `820×1180` iPad Air portrait & `1180×820` landscape — optimized as "Music Stand Mode").
     - **Laptop / Desktop**: `1200px+` (tested at `1440×900` standard laptop).
   - **Adaptive Navigation & Layouts**:
     - **Phone**: Fixed bottom tab bar (5 core tabs: Home, Learn, Tuner, Songs, Chords) + compact top bar with Instrument Switcher and safe-area inset padding (`env(safe-area-inset-bottom)`).
     - **iPad / Tablet**: Collapsible navigation rail or top bar; split-view "Music Stand Mode" in Song Player (scrolling chord sheet + pinned strumming strip + large upcoming chord card side-by-side) and side-by-side headstock + needle meter in Tuner landscape.
     - **Laptop / Desktop**: Persistent left sidebar + multi-column Dashboard, Chord Library grid, and full-width 15-fret interactive fretboard.
   - **Touch & Instrument Ergonomics**: Minimum **44×44 px** tap targets on all interactive controls (tuner pegs, tempo `+/-`, A-B loop handles, Tap Tempo, OMC counter); smooth horizontal touch-scroll with sticky nut/string labels for the Full-Neck Fretboard on Phone; **zero horizontal page overflow** (`scrollWidth <= innerWidth`) across every route and breakpoint.

---

## 8. Automated Testing, Verification & Effectiveness Plan

This section defines the exact test suite any implementing AI agent or engineer must implement and pass before marking any feature complete, plus the post-launch effectiveness verification framework.

### 8.1 Unit & DSP Verification Tests (Vitest)
Run via `npm run test:unit`:

| Test Suite | File Path | Verification Assertions |
| :--- | :--- | :--- |
| **Auth & Password Security** | `src/tests/unit/auth.test.ts` | Verify password hashing never stores plaintext, rejects weak passwords (< 8 chars), normalizes email casing, verifies valid/invalid passwords accurately, and hashes session tokens with SHA-256. |
| **Tuner DSP Accuracy** | `src/tests/unit/tuner-dsp.test.ts` | Generate synthetic 48 kHz `Float32Array(4096)` buffers for all **13 Guitar & Ukulele open strings** (`73.42 Hz` to `440.00 Hz`) at `0`, `-25`, and `+25` cents. Assert detected frequency is within **±1.5 cents** and matches the exact string ID. |
| **Harmonic & Octave Immunity** | `src/tests/unit/tuner-dsp.test.ts` | Generate synthetic plucked-string signals where **2nd harmonic amplitude = 1.5× fundamental** (common on acoustic guitar low E2/A2). Assert detector locks onto the fundamental (not +1200 cents) and triggers the **High-G vs. Low-G octave warning** when G3 (196 Hz) is fed into `uke-standard`. |
| **Noise & Clarity Gate** | `src/tests/unit/tuner-dsp.test.ts` | Feed silence (`0.0`) and white noise (`RMS = 0.008` and `0.05`). Assert detector returns `null` (no false note lock). |
| **Metronome Timing (`OfflineAudioContext`)** | `src/tests/unit/metronome.test.ts` | Render 8 beats at `60 BPM`, `120 BPM`, and `180 BPM` via `OfflineAudioContext` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext)). Detect audio buffer peak sample indices and assert inter-beat intervals match expected ms (`1000ms`, `500ms`, `333.33ms`) within **±1.5 ms**. |
| **ChordPro Parser & Transposer** | `src/tests/unit/chordpro.test.ts` | Parse songs with directives (`{title}`, `{bpm}`, `{capo}`, `{tuning}`), inline chords (`[Am]`, `[Bb]`, `[Cadd9]`), and transpose `+2` / `-3` semitones. Verify sharp/flat enharmonic accuracy and Baritone vs. GCEA chord mapping. |
| **Daily Routine & Playable Song Filter** | `src/tests/unit/curriculum.test.ts` | Given a user with `KnownChord = ["C", "Am", "F", "G7"]`, verify `filterPlayableSongs()` returns exact 4-chord songs, flags 5-chord songs as `"1 Chord Away"`, and prioritizes lowest-mastery `SkillMastery` pairs in `generateDailyRoutine()`. |

### 8.2 End-to-End Browser Tests (Playwright)
Run via `npm run test:e2e` (Chromium):

1. **Deterministic Microphone Injection for Tuner E2E (`src/tests/e2e/tuner.spec.ts`)**:
   - Generate deterministic `.wav` fixtures in test setup (`e2-82.41hz.wav`, `g4-392.00hz.wav`, `g3-196.00hz.wav`).
   - Launch Chromium with fake audio capture flags ([QA Wolf Docs](https://docs.qawolf.com/web-audio-injection)):
     ```ts
     launchOptions: {
       args: [
         "--use-fake-device-for-media-stream",
         "--use-fake-ui-for-media-stream",
         "--use-file-for-fake-audio-capture=/abs/path/to/g4-392.00hz.wav",
       ],
     }
     ```
   - *Note*: Chromium binds `--use-file-for-fake-audio-capture` once per browser instance—launch a separate browser instance per `.wav` fixture.
   - Assert: UI displays **`G4`**, cent deviation within `±5 cents`, status **`In Tune!`**, and feeding `g3-196.00hz.wav` in `uke-standard` renders the **Low-G Octave Warning**.
2. **Email/Password Auth, Onboarding & Left-Handed Mirroring (`src/tests/e2e/onboarding.spec.ts`)**:
   - Sign up via `/signup` with a fresh email & password; verify duplicate signup returns an error; log out and log back in via `/login` (also asserting wrong password is rejected with generic error).
   - Complete onboarding choosing **Ukulele (High-G)** + **Left-Handed** + **Beginner**.
   - Navigate to `/chords` and assert `svguitar` SVG renders 4 strings in mirrored left-handed orientation and persists across full page reload.
3. **One-Minute Changes & Progress Persistence (`src/tests/e2e/practice.spec.ts`)**:
   - Start an OMC drill (`C ↔ F`), simulate 20 switches via Spacebar, end drill, reload page, and assert `DrillRecord` (`score: 20`) and updated `SkillMastery` appear in Dashboard stats.
4. **Song Player A-B Loop & Playable Filter (`src/tests/e2e/songs.spec.ts`)**:
   - Mark `C, Am, F, G7` as known; toggle **"Playable With My Known Chords"**; open a matching Ukulele song; set Tempo to `75%`; set A-B loop on Bars 1–4; press Play and assert beat cursor loops cleanly back to Bar 1 after Bar 4.
5. **Multi-Device Responsive Layout & Touch Targets (`src/tests/e2e/responsive.spec.ts`)**:
   - Run across **Phone (`390×844`)**, **iPad Portrait (`820×1180`)**, **iPad Landscape (`1180×820`)**, and **Laptop (`1440×900`)** viewports on `/dashboard`, `/tuner`, `/chords`, `/fretboard`, and `/songs/[songId]`.
   - Assert zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth`), correct navigation chrome (bottom tab bar on Phone, sidebar on Laptop), and minimum `44×44 px` bounding boxes on primary interactive controls.

### 8.3 Feature Effectiveness Verification (Analytics & Success KPIs)
Instrument lightweight privacy-safe product events (`tuner_string_locked`, `lesson_completed`, `omc_completed`, `practice_session_completed`, `song_played`, `song_ab_loop_used`) in PostgreSQL/analytics to verify real-world learning effectiveness:

| Effectiveness Dimension | Primary Metric | Target Benchmark | How It Validates the Feature |
| :--- | :--- | :--- | :--- |
| **Tuner Usability** | Time-to-tune all strings & lock-on speed | `< 1.5s` per string lock; `> 90%` completion of 4/6 strings | Confirms DSP clarity gate & peg cues work on real laptop/phone mics. |
| **Habit Formation** | Week-1 Practice Frequency (5+ days) & D30 Retention | `≥ 35%` of active sign-ups hitting 3+ days in Week 1; `≥ 40%` D30 retention for 5+ day cohort | Directly benchmarks against Gibson App 2026 retention curve ([Gibson App Report](https://www.gibson.app/guitar-practice-statistics)). |
| **Beginner Breakthrough** | Day 3–5 First Song Play Rate | `≥ 60%` of beginners play a full song by Day 5 | Validates chord-filtered songbook & Day-1 chord sequencing. |
| **Measurable Skill Gain** | Median OMC Chord-Switch Speed Improvement (14 days) | `+15 changes/min` (e.g., `18 → 33/min`) within 2 weeks | Proves daily drills produce objective mechanical improvement. |
| **Difficulty Calibration** | Practice Accuracy Sweet Spot | `85–95%` clean hit rate in beginner drills | Prevents churn from exercises that are too hard (`<70%`) or boring (`>95%`). |

---

## 9. Phased Implementation Roadmap (Agent-Agnostic Execution)

Execute sequentially; do not advance to Phase N+1 until all Phase N unit and E2E tests pass:

1. **Phase 1 — Foundation, Hosting/Supabase Setup, Email/Password Auth & Data Layer**:
   - Initialize Next.js (App Router) + TypeScript + Tailwind CSS + Prisma configured for **Vercel** deployment and **Supabase PostgreSQL** (`DATABASE_URL` + `DIRECT_URL`) + **Supabase Storage** (`src/lib/storage.ts` buckets: `images`, `audio-samples`, `lesson-videos`) + `.env.example`.
   - Implement Email + Password authentication (`/signup`, `/login`, `/api/auth/*`, `bcryptjs`/scrypt hashing, HTTP-only DB `Session` cookies), database schema, seed script, Onboarding flow, Dark Mode default, Left-Handed global toggle, and Guitar/Ukulele Instrument Switcher.
   - *Gate*: `prisma migrate` succeeds; auth unit tests + signup/login/onboarding E2E tests pass.
2. **Phase 2 — Web Audio Core (Tuner & Precision Metronome)**:
   - Build `src/core/dsp/` + `src/core/tunings/` + `public/worklets/pitch-processor.js` (`pitchy` MPM).
   - Build Guitar & Ukulele Tuner UI (Auto, Manual Ear-Tone, Chromatic, peg cues, High-G/Low-G octave warning).
   - Build Web Worker + `AudioContext.currentTime` Metronome & Drum Groove engine + global dockable widget.
   - *Gate*: All Vitest DSP tests (±1.5 cents, harmonic immunity, noise gate), `OfflineAudioContext` timing tests (< 2 ms jitter), and Playwright fake-mic `.wav` E2E tests pass.
3. **Phase 3 — Chord/Scale Library & Daily Practice Engine**:
   - Integrate `svguitar`, `@tombatossals/chords-db`, `tonal`, `smplr` (+ Karplus-Strong fallback), and custom memoized SVG Full-Neck Fretboard.
   - Build One-Minute Changes (OMC), Chord Perfect, Spider/Scale Runner, and the auto-generated Daily Practice Routine Runner with Streak + Skill Mastery persistence.
   - *Gate*: Left-handed mirroring, chord audio playback (High-G vs Low-G), and OMC persistence E2E tests pass.
4. **Phase 4 — 3-Tier Curriculum & Interactive Song Player**:
   - Seed full 3-tier Guitar & Ukulele lessons and 18+ ChordPro practice songs.
   - Build Lesson Player (with troubleshooting accordions and paired drills) and ChordPro Song Player (No-Mic Play-Along, 25%–125% tempo, A-B looper with 1-bar count-in, strumming visualizer with Ukulele `Chuck` icons, Transpose/Capo, "Songs I Can Play" filter, Custom ChordPro import).
   - *Gate*: Song filter, ChordPro transpose unit tests, and A-B looper E2E tests pass.
5. **Phase 5 — Diagnostic Placement, Ear Training & Multi-Device Polish**:
   - Build 2-minute Diagnostic Placement quiz, Ear Training micro-drills (Intervals, Chord Quality, Tune-by-Ear), Skill Mastery Dashboard, Bluetooth latency calibration UI, and PWA manifest + Phone/iPad/Laptop responsive layout audit.
   - *Gate*: Full Vitest + Playwright suite (including `responsive.spec.ts` across Phone, iPad portrait/landscape, and Laptop viewports) green with zero console errors and zero horizontal overflow.

---

## 10. AI Implementation Governance & Iteration Log (`ITERATION_LOG.md`)

Because FirstFret may be implemented and evolved across multiple AI coding agents and sessions, every code-generation iteration must leave a clear, auditable handoff trail:

1. **Mandatory Iteration Log File**: Maintain a root-level Markdown file at `/ITERATION_LOG.md`. Whenever any AI coding agent (or engineer) adds, modifies, or fixes code, it **must** append a new chronological entry to `ITERATION_LOG.md` before finishing the iteration. Never overwrite or delete prior entries.
2. **PRD Quality Standard**: Every future update to `PRD.md` must remain self-contained and unambiguous—specifying exact data contracts, edge cases, acceptance criteria, and automated tests so any coding agent (at Gemini Hydrogen-grade autonomy) can implement and verify it without guesswork.
3. **Required `ITERATION_LOG.md` Entry Template**:
   ```markdown
   ## Iteration <NN> — <YYYY-MM-DD HH:MM>
   - **Agent / Author**: <e.g., Gemini Hydrogen / Agent Name>
   - **PRD Reference**: <e.g., Phase 2 — Feature F1 (Tuner DSP) & F6 (Metronome)>
   - **What Was Added / Changed**:
     - <Concrete bullet list of features, fixes, schema/API updates>
   - **Files Created / Modified**:
     - `<path/to/file>` — <1-line summary>
   - **Tests & Verification Run**:
     - `npm run test:unit`: <pass/fail counts>
     - `npm run test:e2e`: <pass/fail counts, viewports/audio fixtures checked>
   - **Known Gaps / Next Iteration Handoff**:
     - <Any remaining TODOs, edge cases, or next phase prerequisites>
   ```

---

## 11. V2 & V2.5 Free Feature Expansion (Phases 6–8)

All features in Sections 11.1–11.5 are **100% free** for every registered user (no paywalls, no premium tiers), follow FirstFret's **Email + Password-only auth**, **Phone/iPad/Laptop responsiveness**, **strictly MIT / Apache-2.0 / 0BSD licensing**, and **Supabase Free-Tier cost guardrails**.

### 11.1 Phase 6 — Quick-Win Beginner Retention & UX Upgrades (Features F8–F11)

#### Feature F8: Easy / Standard / Full Chord Simplification Toggle (Song Player)
- **Problem Solved**: Prevents Week 1–3 barre/extended-chord drop-off; playing a song on Days 3–5 yields **1.5×** Month-1 retention and staying in the **85–95% accuracy sweet spot** yields **1.7×** retention ([Gibson Learning Report 2026](https://www.gibson.app/guitar-practice-statistics), [UG Tabs Guide](https://help.ultimate-guitar.com/en/articles/6741306-ultimate-guitar-app-tabs-quick-guide), [Moises Releases](https://moises.ai/blog/latest/improvements-latest-releases/)).
- **Spec (`src/core/chordpro/simplify.ts`)**:
  - Add a 3-mode selector (`Easy`, `Standard`, `Full`) inside `SongPlayerClient`.
  - `Easy` mode deterministically substitutes barre/extended chords with beginner-friendly open/1-finger equivalents while keeping song key and capo pitch intact (e.g., Guitar: `F → Fmaj7`, `Bm → Bm7 (open)`, `Cmaj7 → C`, `G → G (1-finger option)`; Ukulele: `Bb → Gm7 / simplified F-shape`, `Bm → Bm7 (2222)`, `E → E7`).
  - Update `"Songs I Can Play"` filter to optionally include songs playable in `Easy` mode.
- **Acceptance Criteria**: Unit tests verify reversible `Easy ↔ Full` mapping without mutating original ChordPro; Song Player chord cards and `svguitar` diagrams update immediately.

#### Feature F9: Chord-Transition Anchor-Finger Visualizer
- **Problem Solved**: **40%** of chord changes are missed (vs. 8% for single notes) and transitions into `D/Dm` fail **49%** of the time ([Gibson Learning Report 2026](https://www.gibson.app/guitar-practice-statistics)).
- **Spec (`src/core/chords/transitions.ts` + `src/components/ChordTransitionCard.tsx`)**:
  - Given any `(fromChord, toChord, instrument, tuningId)`, compute shared **anchor fingers** (same finger on same string & fret), **guide fingers** (same finger sliding along the same string), and recommended finger placement order.
  - Render a side-by-side **From → To** transition strip inside One-Minute Changes (OMC) and Chord Library with color-coded anchor badges (emerald ring) and animated step hints.
- **Acceptance Criteria**: Pure-TS unit tests confirm anchor detection for Guitar (`G → D` ring finger on B-string fret 3, `C → Am` index on B-string fret 1, `Am → C`) and Ukulele (`F → G7` index on E-string fret 1, `Am → F` middle on G-string fret 2).

#### Feature F10: "No Guitar?" Interactive Fretboard Note-Finding Sprints
- **Problem Solved**: Preserves the **5+ days/week** Week-1 habit (**66%** Month-1 retention vs. 3% for 1 day) when learners are commuting or away from their instrument ([Fender Play](https://www.fender.com/play), [Tenuto](https://www.musictheory.net/products/tenuto)).
- **Spec (`/fretboard` Sprint Mode + `src/core/scales/sprints.ts`)**:
  - 60-second timed challenge (or 10-question sprint) quizzing **Note Locations** (e.g., *"Tap all F# notes on strings 1–6"*), **Intervals** (e.g., *"Tap the Minor 3rd above A"*), and **Triad Tones**.
  - Supports **Touch Mode ("No Guitar?")** on the SVG fretboard (using `≥44×44 px` full-cell hit rects) AND optional **Mic Mode** using existing `pitchy` single-note detection.
  - Logs high scores to `DrillRecord` (`drillType: "FRETBOARD_SPRINT"`).

#### Feature F11: Week-1 Ergonomics & Callus Survival Card + Zen Mode
- **Problem Solved**: Prevents early fingertip/tension churn ([r/guitarlessons Calluses](https://www.reddit.com/r/guitarlessons/comments/1b4qqle/guitar_calluses_beginner/)) and avoids the March 2026 backlash against forced, unskippable XP/streak pop-ups ([r/guitarlessons JG Rant](https://www.reddit.com/r/guitarlessons/comments/1s3tvlo/rapid_enshittifaction_of_justin_guitar_app/)).
- **Spec**:
  - Dismissible **Week-1 Survival Card** on `/dashboard` for Beginner profiles during Days 1–7: light-touch pressure test, fingernail trim tip, 10-minute session cap recommendation for Days 1–3, and wired-headphones tip (correlated with **1.8×** Month-1 retention).
  - **`zenMode` boolean** in `UserSettings` (`/settings` toggle): hides streak counters, badge celebration banners, and gamification prompts for a calm, distraction-free practice interface.

---

### 11.2 Phase 7 — V2 Core Differentiators (Features F12–F15)

#### Feature F12: Muted-String Rhythm & "Silent Bars" Strumming Trainer
- **Problem Solved**: Top beginner complaint across Simply Guitar & Kala is lack of real strumming/rhythm feedback without brittle polyphonic mic failures ([r/ukulele Kala](https://www.reddit.com/r/ukulele/comments/1b2avq2/kalas_ukulele_app_is_it_worth_it/), [r/guitarlessons PulseMaster](https://www.reddit.com/r/guitarlessons/comments/1sy4fry/free_rhythm_trainer_with_strumming_pattern_and/)).
- **DSP Architecture (`src/worklets/onset-processor.ts` → `public/worklets/onset-processor.js`)**:
  - Uses **`fft.js` `4.0.4` (MIT)** inside an `AudioWorkletProcessor` (served from `public/worklets/` to avoid Next.js 15 Webpack `importScripts` errors) with `echoCancellation: false, noiseSuppression: false, autoGainControl: false`.
  - Accumulates 128-sample blocks into a **512- or 1024-sample ring buffer** (128-sample hop, **~2.7 ms** resolution at 48 kHz) computing **RMS + High-Frequency Content (HFC)** + **half-wave rectified Spectral Flux**.
  - Adaptive peak-picking (`mean + delta * std` over ~200 ms) + **70–100 ms refractory gate** so one 30–45 ms strum across 6 strings scores as 1 onset.
  - Latency compensation: `audioCtx.baseLatency + audioCtx.outputLatency` + **4-Click Acoustic Loopback Calibration** (user claps/strums 4 clicks; median offset saved to `UserSettings.audioLatencyOffsetMs` / `localStorage`).
- **Practice Modes (`/practice` Rhythm Tab)**:
  - **Muted-String Groove Lock**: Mute strings with fretting hand and strum `D-DU-UDU` or `Island Strum`, scored per beat in ms (`Early < -35ms`, `On-Time ±35ms`, `Late > +35ms`).
  - **Silent Bars**: Metronome clicks for 2 bars, mutes for 1–2 bars while keeping visual beat hidden, then reports how far early/late the learner drifted on Beat 1.
  - **Rhythm Pyramids**: Climbs subdivisions (`1/4 → 1/8 → Triplet → 1/16`) at a single BPM.

#### Feature F13: "Day 1 vs. Day 30" Audio-First Practice Journal
- **Problem Solved**: Directly counters the **45% "no progress / plateau"** quit rate by letting learners hear objective improvement over time ([Gibson Learning Report 2026](https://www.gibson.app/guitar-practice-statistics), [r/guitarlessons Daily Practice](https://www.reddit.com/r/guitarlessons/comments/1njqav2/daily_practice/)).
- **Architecture (`src/components/PracticeJournalClient.tsx`, `/journal`, `/api/journal/*`)**:
  - Uses browser **`MediaRecorder` API** with runtime `isTypeSupported()` negotiation:
    - **Audio-First (Default)**: `audio/webm;codecs=opus` → `audio/webm` → `audio/mp4;codecs=mp4a.40.2` @ `audioBitsPerSecond: 48000` (~150 KB per 30-second clip → fits ~5,400–8,300 clips in Supabase's 1 GB Free Tier and ~33,000 playbacks in 5 GB monthly egress) ([Supabase Pricing](https://supabase.com/pricing), [Safari 18.4 WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)).
    - **Optional Milestone Video (30s cap)**: `video/webm;codecs=vp9,opus` → `video/mp4;codecs=avc1.42E01E,mp4a.40.2` @ `500 kbps` video + `48 kbps` audio (480p @ 24 fps, ~2 MB).
  - **Direct Signed Uploads**: `POST /api/journal/upload-url` authenticates the user, enforces free-tier quota (**max 20 clips or 10 MB/user**), and returns a Supabase `createSignedUploadUrl` token; client uploads directly via `uploadToSignedUrl` with `cacheControl: "31536000"` (bypassing Vercel serverless body limits) and plays immediate takes via local `URL.createObjectURL(blob)`.
  - **Milestone UX**: Prompts a 30s capture at **Day 1, Day 7, Day 30, and Day 90**, with a **Side-by-Side A/B Compare** player (`Day 1` vs. `Today`) tagged by chord/song/BPM.

#### Feature F14: Spaced-Repetition (FSRS) Review Queue
- **Problem Solved**: Prevents skill decay across modules without manual flashcard setup ([Fretzl](https://fretzl.com/)).
- **Architecture (`src/core/srs/scheduler.ts`, `ts-fsrs` MIT)**:
  - Uses **`ts-fsrs`** (MIT; run client-side or pin `v5.x` if server runs Node 22; `v6.0.0` requires Node ≥24) ([ts-fsrs - npm](https://www.npmjs.com/package/ts-fsrs)) targeting `desiredRetention = 0.90`.
  - Tracks `SrsCard` items (`CHORD_PAIR`, `SCALE`, `SONG`, `RHYTHM`) per `InstrumentProfile`.
  - Maps drill/song outcomes (`accuracyPct` or `achievedTempoPct`) to FSRS ratings (`Again`, `Hard`, `Good`, `Easy`) and feeds due cards directly into `GET /api/practice/daily`.

#### Feature F15: "Riff Repeater" Auto-Speed-Up (Song Player Upgrade)
- **Problem Solved**: Automates disciplined slow-to-fast practice inside A-B loops ([Rocksmith+ Gameplay Support](https://www.ubisoft.com/en-us/help/rocksmith-plus/gameplay)).
- **State Machine (`src/core/chordpro/riff-repeater.ts`)**:
  - Configurable `startTempoPct` (default `60%`), `targetTempoPct` (`100%`), `stepPct` (`5%`), and `cleanPassesRequired` (`2`).
  - **Hysteresis Rules**: After **2 consecutive clean loop passes** (≥85% accuracy or user clicks "Clean Pass"), auto-increment tempo `+5%` up to `targetTempoPct`. On an error pass, reset `cleanStreak = 0`; step down `-5%` only after **2 consecutive error passes** (or 1 severe `<60%` pass) to prevent tempo ping-ponging.
  - Feeds final achieved `currentTempoPct / targetTempoPct` into FSRS (`F14`).

---

### 11.3 Phase 8 — V2.5 Pro & Intermediate Moat (Features F16–F19)

#### Feature F16: iReal Pro-Style Interactive Jam Track Generator + Live Chord-Tone Fretboard
- **Problem Solved**: Breaks the intermediate plateau by letting Guitar & Ukulele players improvise over live progressions with real-time fretboard chord-tone targeting ([Strum Avenue](https://strumavenue.com/top-resources-for-acoustic-guitar-backing-tracks/), [Guitar Master](https://guitarmaster.fr/en/ireal-pro-guitar-pro-alternative/)).
- **Architecture (`/jam`, `src/core/jam/generator.ts`, `src/audio/jam-engine.ts`)**:
  - Uses **`tonal` (MIT)** to parse any editable chord chart (presets: `I–V–vi–IV Pop`, `12-Bar Blues in A/C`, `Jazz II–V–I`, `Bossa / Island Groove`) into shell/rootless comping voicings (C3–G4) and 2-feel / 4-beat walking basslines (root → 3rd → 5th → chromatic approach).
  - Plays live backing band via **`smplr` `1.2.1` (MIT)** (`Smolken` double bass, `DrumMachine`, `ElectricPiano`, `Sequencer` with `CacheStorage()` + mirrored sample URLs via `src/lib/storage.ts`, plus Karplus-Strong/Web Audio synth fallback) with individual instrument volume/mute mixer.
  - **Live Fretboard Sync**: Uses `Sequencer` scheduled `AudioContext` timestamps (`delayMs = (time - audioCtx.currentTime) * 1000` / `requestAnimationFrame` polling—never the 200 ms lookahead `onStart` callback) to highlight the active chord's **Root, 3rd, 5th, and 7th** on `FullNeckFretboard` across both Guitar and High-G/Low-G/Baritone Ukulele.

#### Feature F17: Guided CAGED & Triads Pathways (Guitar + Intermediate Ukulele)
- **Problem Solved**: Eliminates the **Month-3 Cliff** for both Guitarists and underserved Intermediate Ukulele players ([Pickup Music Review 2026](https://thecreativeoutlet.co.uk/blog/pickup-music-review-2026), [r/ukulele Kala Thread](https://www.reddit.com/r/ukulele/comments/1vod9bj/kala_app/)).
- **Spec**: Seed structured 4-week guided pathways (`CAGED Fretboard Mastery`, `Triads Across the Neck`, `Blues Soloing`, and `Intermediate Low-G & Baritone Ukulele Chord-Melody`) in `prisma/seed.ts` linking directly to `Fretboard`, `Jam Tracks (F16)`, and `Riff Repeater (F15)`.

#### Feature F18: Real-Time Open-Chord Chromagram Drills
- **Architecture (`src/core/dsp/chromagram.ts` + `public/worklets/chroma-processor.js`)**:
  - Wait **60–100 ms post-onset** (skipping pick transient), compute a **4096-sample Hann-windowed FFT** (`fft.js`, ~10.7 Hz bin resolution so low `E2` 82.4 Hz and `A2` 110 Hz resolve cleanly), fold `75 Hz – 1200 Hz` into 12 L2-normalized pitch classes, average 3–5 frames, and match via cosine similarity against `tonal`-generated chord templates.
  - Scoped to **open/barre major & minor chord drills** (~75–85% accuracy on clean acoustic input); **No-Mic Play-Along** remains the default for songs.

#### Feature F19: Post-Take Solo/Arpeggio Audio-to-MIDI Review & Local MP3 Slow-Downer
- **Post-Take Solo Review (`src/workers/basic-pitch-worker.ts`)**:
  - Lazy-loads **`@spotify/basic-pitch` `1.0.1` (Apache-2.0)** inside a dedicated Web Worker (~2.2 MB total with TFJS; zero impact on initial page load) to transcribe recorded Practice Journal (`F13`) solos/arpeggios into MIDI notes + pitch bends overlaid on the fretboard for asynchronous grading ([`@spotify/basic-pitch` - npm](https://www.npmjs.com/package/@spotify/basic-pitch)).
- **Local Audio Slow-Downer (`/songs/local-looper`)**:
  - Uses **`signalsmith-stretch` (MIT)** in an `AudioWorklet` so users can drag-and-drop any local MP3/WAV file from their device for pitch-preserving `25%–125%` slow-down and A-B looping **100% client-side** ($0 server/storage cost, zero copyright upload risk) ([Signalsmith Stretch](https://signalsmith-audio.co.uk/code/stretch/)).

---

### 11.4 V2 Prisma Schema & API Additions

Add to `prisma/schema.prisma` (and run `npx prisma migrate dev --name v2_features`):
- On `UserSettings`: add `zenMode Boolean @default(false)` and `week1GuideDismissed Boolean @default(false)`.
- New models:
  - `JournalEntry`: `id`, `userId`, `instrument`, `mediaType ("AUDIO" | "VIDEO")`, `storagePath`, `mimeType`, `sizeBytes`, `durationSeconds`, `milestoneTag ("DAY_1" | "DAY_7" | "DAY_30" | "DAY_90" | "CUSTOM")`, `chordOrSongRef?`, `bpm?`, `notes?`, `createdAt`.
  - `SrsCard`: `id`, `profileId`, `cardType ("CHORD_PAIR" | "SCALE" | "SONG" | "RHYTHM")`, `itemKey`, `displayName`, `dueAt`, `stability`, `difficulty`, `elapsedDays`, `scheduledDays`, `reps`, `lapses`, `state`, `lastReviewAt?` (`@@unique([profileId, cardType, itemKey])`).
  - `JamTrackPreset`: `id`, `userId?` (null = public seeded), `title`, `style ("POP" | "BLUES" | "JAZZ" | "ISLAND" | "FOLK")`, `instrument`, `bpm`, `timeSignature`, `progressionJson` (bars + chord symbols), `isPublic`.
- New REST Endpoints:
  - `POST /api/journal/upload-url`, `GET /api/journal`, `POST /api/journal`, `DELETE /api/journal/[id]` (ownership-checked).
  - `GET /api/srs/due?instrument=GUITAR`, `POST /api/srs/review`.
  - `GET /api/jam/presets`, `POST /api/jam/presets`.

### 11.5 V2 Phased Roadmap & Automated Verification Gates (Phases 6–8)

6. **Phase 6 — Beginner Retention Quick Wins (F8–F11)**:
   - Implement Easy/Standard/Full chord simplification, Anchor-Finger Transition Visualizer, "No Guitar?" Fretboard Sprints, Week-1 Survival Card, and Zen Mode toggle.
   - *Gate*: Unit tests for chord simplification & anchor detection (`src/tests/unit/v2-quickwins.test.ts`) + Playwright E2E verifying `Easy` mode swap, touch sprint scoring, and Zen Mode hiding streak badges across Phone/iPad/Laptop.
7. **Phase 7 — V2 Core Differentiators (F12–F15)**:
   - Implement `onset-processor.js` (`fft.js` HFC/Spectral Flux + 70–100 ms refractory gate + Silent Bars + 4-click loopback calibration), Audio-First Practice Journal (`MediaRecorder` + Supabase signed upload + quota enforcement + A/B compare), `ts-fsrs` SRS Queue, and Riff Repeater Auto-Speed-Up.
   - *Gate*: Vitest synthetic percussive-strum onset accuracy tests (`±15 ms`), FSRS scheduling & Riff Repeater hysteresis unit tests, and Playwright E2E tests verifying Journal quota/upload flow and Riff Repeater tempo auto-increment.
8. **Phase 8 — V2.5 Pro Moat (F16–F19)**:
   - Implement iReal-style Jam Track Generator + live chord-tone fretboard sync, CAGED/Triads & Intermediate Ukulele pathways, 4096-pt Open-Chord Chromagram drills, lazy-loaded `@spotify/basic-pitch` Web Worker post-take review, and `signalsmith-stretch` local MP3 A-B looper.
   - *Gate*: Vitest tests for walking-bass/chord-tone generation & 4096-pt open-chord chromagram accuracy (`C, G, D, Am, Em` synthetic harmonic chords), plus Playwright E2E confirming zero console errors, zero horizontal overflow across Phone/iPad/Laptop, and `ITERATION_LOG.md` updated.
