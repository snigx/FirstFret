# FirstFret — Performance, Crash, Navigation & Tuner UX Review (Round 3)

**Review Date:** 2026-11-30  
**Scope:** Localhost Manual Testing Feedback — Navigation & Signup Latency, Lesson/Song Client-Side Exceptions, Duplicate Instrument Switchers, and Tuner UI/UX Redesign  
**Previous Review Status:** Round 2 items (`#1–#12`) were implemented in the codebase; prior review comments have been cleared per review policy.  
**Status:** Action Required — Fix the `2 P0/P1` stability & performance items and `4 P2` UI/UX improvements below, verify with Vitest + Playwright, and log in `ITERATION_LOG.md`.

---

## P0 — Critical (White Screen Client-Side Exceptions on Lesson & Song Detail Pages)

### 1. Missing Error Boundaries & Unhandled Client Exceptions on `/learn/[instrument]/[lessonId]` and `/songs/[songId]`
- **Files:** `src/app/error.tsx` (missing), `src/app/global-error.tsx` (missing), `src/components/ChordDiagram.tsx`, `src/components/VexTabSnippet.tsx`, `src/components/LessonPlayerClient.tsx`, `src/components/SongPlayerClient.tsx`
- **Root Cause:**
  1. Navigating to `/learn/[instrument]/[lessonId]` or `/songs/[songId]` rendered Next.js's default white `"Application error: a client-side exception has occurred"` page. Whenever a chunk hash changes across rebuilds (`ChunkLoadError`) or a client-side SVG/VexFlow error occurs, there is **no `error.tsx` or `global-error.tsx`** to recover cleanly.
  2. `ChordDiagram.tsx` calls `new SVGuitarChord(el)...draw()` with no `try/catch`; `VexTabSnippet.tsx` runs `import("vexflow").then(...)` with no `.catch()` or `try/catch` around VexFlow v5 SVG rendering; `LessonPlayerClient.tsx` casts `lesson.contentJson as unknown as LessonContentPayload` with no runtime null/shape guards.
- **Actionable Fixes:**
  1. Add Dark Mode **`src/app/error.tsx`** and **`src/app/global-error.tsx`** components:
     - Detect `ChunkLoadError` / `"Loading chunk"` / `"Failed to fetch dynamically imported module"` and perform a guarded one-time `window.location.reload()` (tracked via `sessionStorage` to prevent infinite loops).
     - Otherwise display a clean Dark Mode recovery card with `"Try Again"` (`reset()`) and `"Return to Dashboard"` links.
  2. Wrap `SVGuitarChord` rendering in `src/components/ChordDiagram.tsx` inside `try/catch` (with a clean inline fallback showing chord name & fret numbers if drawing fails).
  3. Wrap `import("vexflow")` and VexFlow drawing in `src/components/VexTabSnippet.tsx` inside `try/catch` + `.catch()` with a safe text-TAB fallback so VexFlow font/SVG errors can never crash a lesson page.
  4. Add defensive null/array fallbacks in `LessonPlayerClient.tsx` (`lesson.teachesChords ?? []`, `lesson.content?.summary ?? ""`, `lesson.content?.pairedDrill?.chords ?? []`) and `SongPlayerClient.tsx` (safe empty-bars guard).
  5. Add a Playwright E2E regression test that signs up as a **Guitar Beginner**, clicks `"Start Lesson"` on `"Your First Two Chords: Em & A"` (`/learn/guitar/[id]`), and opens `"Campfire Sunrise (2-Chord Starter)"` from `/songs` — asserting zero `pageerror` / console errors and visible chord diagrams + VexFlow TAB.

---

## P1 — High (4–5 Second Menu Navigation Lag & Slow Signup on Localhost)

### 2. Eliminate Remote DB Waterfalls, Add Instant Navigation Feedback (`loading.tsx`), and Speed Up Auth
- **Files:** `src/lib/auth.ts`, `src/app/api/auth/signup/route.ts`, `src/app/signup/page.tsx`, `src/app/login/page.tsx`, `src/components/AppShell.tsx`, `src/app/**/page.tsx`, `src/core/chords/catalog.ts`, `package.json`
- **Root Causes Identified:**
  1. **Zero `loading.tsx` skeletons & no shared `(app)/layout.tsx`**: Clicking any sidebar menu item shows **zero visual feedback** while Next.js waits for the full Server Component RSC payload, making the app feel frozen for 4–5 seconds. Without `loading.tsx`, Next.js also cannot prefetch dynamic route segments on `<Link>` hover/viewport. Additionally, `<AppShell>` is re-mounted inside every `page.tsx` instead of persisting in a shared layout.
  2. **Remote Supabase DB (`aws-0-ap-southeast-2`, Sydney ~180–250 ms RTT) + over-fetching & sequential queries**:
     - Every protected page calls `getCurrentSessionUser()`, which runs a heavy 4-table nested Prisma `include` (`Session → User → settings + instrumentProfiles → knownChords + skillMasteries`) even on routes that don't need `knownChords` or `skillMasteries` (`/learn`, `/tuner`, `/settings`, `/fretboard`, `/ear-training`).
     - Static catalog data (`prisma.lesson.findMany()`, public `prisma.song.findMany()`, and lesson/song detail lookups) is re-queried from Sydney Postgres on every single page click instead of being cached.
     - `/learn/[instrument]/[lessonId]` executes 3 sequential DB round-trips (`getCurrentSessionUser` → `lesson.findUnique` → `userLessonProgress.findUnique`).
  3. **Slow Signup / Login**:
     - `BCRYPT_ROUNDS = 12` in pure-JS `bcryptjs` (`src/lib/auth.ts`) blocks Node.js for ~350–600 ms on every signup/login.
     - `src/app/signup/page.tsx` and `src/app/login/page.tsx` call `window.location.assign(...)`, forcing a full cold HTML + JS reload instead of a soft App Router transition.
  4. **Heavy synchronous JSON imports**: `src/core/chords/catalog.ts` synchronously imports both `@tombatossals/chords-db/lib/guitar.json` and `ukulele.json` on every route that touches chords.
- **Actionable Fixes:**
  1. **Shared Layout + Instant Skeletons**:
     - Add **`loading.tsx`** skeletons for authenticated routes (e.g., `src/app/dashboard/loading.tsx`, `src/app/learn/loading.tsx`, `src/app/songs/loading.tsx`, `src/app/practice/loading.tsx`, `src/app/chords/loading.tsx`, `src/app/tuner/loading.tsx`, `src/app/fretboard/loading.tsx`, `src/app/ear-training/loading.tsx`, `src/app/settings/loading.tsx` — or move authenticated pages under a shared `src/app/(app)/layout.tsx` + `src/app/(app)/loading.tsx` so `<AppShell>` stays mounted across transitions!).
     - Add immediate optimistic active styling + subtle loading indicator on `AppShell` nav links when clicked (`pendingHref` state cleared when `pathname` updates) so clicks feel instantaneous (`<50 ms`).
  2. **Cache Static Catalogs & Slim Session Queries**:
     - Wrap `prisma.lesson.findMany`, `prisma.lesson.findUnique`, and public `prisma.song.findMany` in `unstable_cache` (e.g. `revalidate: 3600`, tags `["lessons"]` / `["songs"]`) in a new `src/lib/catalog-cache.ts` helper.
     - Wrap `getSessionAccount()` / `getCurrentSessionUser()` in React's `cache()` (`import { cache } from "react"`) so layout + page deduplicate within a single request, and add a lean `getSessionWithProfiles()` helper (without `knownChords` / `skillMasteries`) for routes that don't need them (`/learn`, `/tuner`, `/settings`, `/fretboard`, `/ear-training`, `/learn/[instrument]/[lessonId]`).
     - Parallelize independent DB queries (`Promise.all`) in `LessonDetailPage` and `SongDetailPage`.
  3. **Faster Auth**:
     - Lower `BCRYPT_ROUNDS` from `12` to `10` in `src/lib/auth.ts` (OWASP-compliant, ~4× faster hashing).
     - Use `router.push(...)` + `router.refresh()` (with a brief loading state on the submit button) instead of `window.location.assign(...)` where appropriate, or keep `router.replace` on signup → `/onboarding`.
  4. **Local Dev Speed**:
     - Update `"dev": "next dev --turbopack"` in `package.json` for fast local route compilation.

---

## P2 — Medium (UI Cleanup & Tuner Redesign)

### 3. Remove Duplicate Guitar / Ukulele Switcher on Signed-In Pages
- **Files:** `src/components/TunerClient.tsx` (lines 345–366), `src/components/ChordsClient.tsx` (lines 290–311), `src/components/FretboardClient.tsx` (lines 100–126)
- **Issue:** When signed in, `<AppShell>` already provides a persistent **Guitar | Ukulele** switcher in the left sidebar (Laptop) and top header (Phone/iPad). Rendering a second Guitar/Ukulele toggle inside the page header on `/tuner`, `/chords`, and `/fretboard` is redundant and clutters the layout.
- **Actionable Fix:**
  - Conditionally render the in-page `Guitar | Ukulele` switcher **only when `isGuest === true`** across `TunerClient.tsx`, `ChordsClient.tsx`, and `FretboardClient.tsx`.
  - When signed in (`!isGuest`), update the `/tuner` page title dynamically to `Guitar Tuner` or `Ukulele Tuner` (consistent with `Guitar Curriculum` and `Guitar Practice Songs`).
  - Update any E2E tests that click the in-page switcher on signed-in routes to use the `AppShell` sidebar/header switcher instead.

### 4. Redesign Tuner UI/UX for Effortless, Modern Hands-Free Tuning
- **Files:** `src/components/TunerClient.tsx`, `src/components/TunerMeter.tsx`, `src/components/HeadstockSvg.tsx`
- **Issue:** The current tuner separates `"Start Microphone"` into the top-right corner, stacks two heavy control bars above the tuner, displays a sparse static semicircular needle when idle, and breaks card alignment when clicking a peg switches to `Manual / Ear` mode with a bottom banner.
- **Actionable Redesign:**
  1. **Zero-Friction Mic Activation**:
     - On mount, query `navigator.permissions?.query({ name: "microphone" as PermissionName })`. If already `"granted"`, **auto-start the microphone** immediately (with a compact `"Pause Mic"` pill in the corner) so returning players can pluck right away hands-free.
     - When permission is not yet granted (or when paused), place a prominent, pulsing **"Tap to Start Tuning"** CTA centered directly inside the main meter panel (with a subtle `"Processed locally in your browser"` privacy caption) instead of hiding `"Start Microphone"` in the top-right header.
  2. **Clean Single-Row Control Bar**:
     - Collapse the stacked header + toolbar into one slim, uncluttered bar: **Title** (`Guitar Tuner` / `Ukulele Tuner`), **Tuning Preset dropdown**, a compact **Auto / Chromatic** pill, and an icon-only **Lock Chime** toggle button. (No separate `"Manual / Ear"` tab or `"Unlock Auto"` button needed — tapping any peg plays its tone and locks that string with a small dismissible `"Locked: A2 ×"` chip inside the headstock header.)
  3. **High-Contrast Horizontal Sliding Pitch Ribbon (GuitarTuna / Fender Tune Style)**:
     - Upgrade `TunerMeter.tsx` to a wide, modern **horizontal pitch track** centered on a glowing emerald `0` target zone with an animated sliding pitch indicator bubble/needle, ambient color glow (red → amber → emerald green flash on lock), and unmistakable plain-English action text (`← Too Low · Tighten Peg`, `IN TUNE ✓`, `Too High · Loosen Peg →`).
     - Keep `Hz` and `cents` as clean secondary telemetry underneath the giant note readout (`A2`), and render an **All-Strings Progress Strip** (`E · A · D · G · B · E`) that checks off each string in emerald green, finishing with a `"All Strings Tuned! Start Practicing →"` banner.
  4. **Richer Interactive Headstock**:
     - Add a **3×3 vs. 6-in-line** headstock layout toggle for Guitar (acoustic vs. electric headstocks) and subtle **string-vibration highlight** on the active string SVG line when plucked or detected.
     - Keep both cards symmetrically aligned (`h-full`) with zero layout jump when locking/unlocking a string.

### 5. Organize & Sort Chord Library (`/chords`) by Practical Usage & Chord Families
- **Files:** `src/core/chords/catalog.ts` (`getAllChordsForFilter`), `src/components/ChordsClient.tsx`
- **Issue:**
  1. `getAllChordsForFilter()` currently iterates `CHORD_ROOTS` (`C, C#, D, Eb...`) × all 9 `CHORD_QUALITIES`, dumping `C, Cm, C7, Cmaj7, Cm7, Csus2, Csus4, Cdim, C5, C#, C#m...` into a single flat grid.
  2. `ChordsClient.tsx` silently slices `chords.slice(0, 36)`, so common beginner chords like `G`, `E`, `Em`, `A`, `Am`, and `F` are completely cut off from the default page unless the user manually searches for them.
- **Actionable Fix (modeled on JustinGuitar, ChordBank & Fender Play):**
  1. **Smart Default "Most Used First" Ordering (`sortChordsByUsage` in `src/core/chords/catalog.ts`)**:
     - **Guitar**:
       - Tier 1 — *Beginner Essentials (Major first, then Minor)*: `G, C, D, E, A, Em, Am, Dm`
       - Tier 2 — *Common Song & Barre Chords*: `F, Bm, Cmaj7, Fmaj7, G7, D7, A7, E7, C7, B7`
       - Tier 3 — *Remaining Major → Minor → 7th/maj7/m7 → sus2/sus4 → Power (5) → dim*, always ordering natural roots (`C, D, E, F, G, A, B`) before sharps/flats (`C#, Eb, F#, Ab, Bb`).
     - **Ukulele**:
       - Tier 1 — *Beginner Essentials (Major first, then Minor)*: `C, F, G, A, D, Am, Em, Dm, G7`
       - Tier 2 — *Common Next Chords*: `Bb, E, Bm, C7, F7, A7, D7, E7, Cmaj7, Fmaj7`
       - Tier 3 — *Remaining Major → Minor → 7th/maj7/m7 → sus2/sus4 → dim*, natural roots before sharps/flats.
  2. **One-Tap Category Pills** above the chord grid (`All (Most Used)`, `Essentials`, `Major`, `Minor`, `7th & Jazz`, `Sus & Power`, and `My Known` when signed in) so players can jump straight to a chord family without touching dropdowns.
  3. **Explicit Sort Dropdown** (`Most Used` default | `Major First` | `A–Z by Root`).
  4. **Section Headers & "Load More" Pagination**: When viewing `All (Most Used)` with no search active, group the top section clearly (e.g., `"Beginner Essentials"` badge/header before `"More Chords"`), and replace the silent `.slice(0, 36)` cutoff with a `"Show More Chords (showing X of Y)"` button so all chords remain accessible.
  5. Add a Vitest unit test in `src/tests/unit/chords-scales.test.ts` verifying default Guitar ordering starts with `G, C, D, E, A, Em, Am, Dm` and Ukulele starts with `C, F, G, A, D, Am, Em, Dm, G7`.

### 6. Collapse "Change Password" Behind a Button & Add Show/Hide Password Toggles in Settings
- **File:** `src/components/SettingsClient.tsx` (lines 275–315)
- **Issue:**
  1. The **Change Password** card on `/settings` always displays the `Current Password` and `New Password` inputs even when the user isn't changing their password, adding unnecessary visual clutter (and triggering browser password-manager autofill popups on routine settings visits).
  2. Neither password input has a visibility toggle button (`Eye` / `EyeOff`), unlike `/signup` and `/login`.
- **Actionable Fix:**
  1. Render a compact **Password / Security** row by default (matching the `"Session"` card below it) with a `44×44 px` **"Change Password"** button.
  2. Clicking **"Change Password"** reveals the `Current Password` and `New Password` form along with `"Update Password"` and `"Cancel"` buttons (closing and clearing the inputs on Cancel or successful update, while keeping the success confirmation message visible).
  3. Add a `44×44 px` show/hide password toggle button (`Eye` / `EyeOff` from `lucide-react`, matching `src/app/signup/page.tsx`) inside both the `Current Password` and `New Password` inputs (with `aria-label="Show password"` / `"Hide password"` and `pr-12` input padding so text never overlaps the icon).
