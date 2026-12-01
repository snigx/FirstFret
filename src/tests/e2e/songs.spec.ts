import { expect, test } from "@playwright/test";

test.describe("Phase 4 — 3-Tier Curriculum & Interactive ChordPro Song Player", () => {
  test("completes lesson, filters Playable & 1-Chord-Away songs, loops Bars 1-4 at 75% tempo, transposes, and imports ChordPro", async ({
    page,
  }) => {
    const email = `songs-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. Sign up & onboard as Ukulele Beginner
    await page.goto("/signup");
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByRole("button", { name: /Ukulele/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Open Day-1 Ukulele Lesson, verify TAB snippet & mark complete to unlock C, Am, F, G7
    await page.goto("/learn");
    await page.getByRole("link", { name: /Play Hundreds of Songs with C, Am, F & G7/i }).first().click();
    await expect(page.getByTestId("vex-tab-snippet").locator("svg")).toBeVisible();
    await page.getByTestId("mark-lesson-complete").click();
    await expect(page.getByTestId("lesson-completed-banner")).toContainText(
      "Unlocked C, Am, F, G7"
    );

    // 3. Navigate to /songs & toggle "Playable With My Known Chords"
    await page.goto("/songs");
    await expect(page.getByTestId("songs-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await page.getByTestId("playable-filter-toggle").click();
    await expect(page.getByTestId("song-card-uke-island-breeze-four-chords")).toBeVisible();
    await expect(page.getByTestId("one-chord-away-section")).toContainText("Em");

    // 4. Import a custom ChordPro song
    await page.getByRole("button", { name: "Import Custom ChordPro" }).click();
    await page.getByRole("button", { name: "Save to My Library" }).click();
    await expect(page.getByText("My Practice Jam")).toBeVisible();

    // 5. Open Island Breeze song player -> Set Tempo to 75%, A-B Loop Bars 1-4, Play & assert loop back to Bar 1
    await page.getByTestId("song-card-uke-island-breeze-four-chords").click();
    await expect(page.getByTestId("song-player-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("song-hear-chord-btn")).toBeVisible();
    await page.getByTestId("song-hear-chord-btn").click();

    // Decrease tempo from 100% to 75% using '-' button (5 clicks of 5%)
    const minusTempoBtn = page.getByRole("button", { name: "Decrease tempo 5%" });
    for (let i = 0; i < 5; i++) {
      await minusTempoBtn.click();
    }
    await expect(page.getByTestId("tempo-pct-label")).toContainText("75%");

    // Transpose +2 semitones and verify C -> D
    await page.getByRole("button", { name: "Transpose up" }).click();
    await page.getByRole("button", { name: "Transpose up" }).click();
    await expect(page.getByTestId("song-bar-1")).toContainText("D");

    // Enable A-B loop on Bars 1-4
    await page.getByLabel("Loop Start Bar").selectOption("1");
    await page.getByLabel("Loop End Bar").selectOption("4");
    await page.getByTestId("ab-loop-toggle").click();
    await expect(page.getByTestId("ab-loop-toggle")).toContainText("Loop On");

    // Start Play and verify beat cursor reaches Bar 4 and loops back to Bar 1 (1x loop)
    await page.getByTestId("song-play-btn").click();
    await expect(page.getByTestId("song-bar-4")).toHaveAttribute(
      "data-active",
      "true",
      { timeout: 35_000 }
    );
    await expect(page.getByText("Bars 1–4 (1x)")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("song-bar-1")).toHaveAttribute(
      "data-active",
      "true",
      { timeout: 15_000 }
    );

    // Pause cleanly
    await page.getByTestId("song-play-btn").click();
  });

  test("enforces private song progress ownership, Practice Mode bar-by-bar pause, A-B loop Up Next preview, and dock non-collision", async ({
    browser,
    baseURL,
    page,
  }) => {
    const ts = Date.now();
    const ownerEmail = `song-owner-${ts}@firstfret.test`;
    const otherEmail = `song-other-${ts}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. User A signs up (Ukulele Beginner) and creates a 6-bar private song
    await page.goto("/signup");
    await page.fill("#email", ownerEmail);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByRole("button", { name: /Ukulele/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    const customSongRes = await page.evaluate(async () => {
      const chordProContent = [
        "{title: Private Six Bar Study}",
        "{artist: Test User}",
        "{tempo: 180}",
        "{time: 4/4}",
        "{capo: 0}",
        "{strum: D-DU-UDU}",
        "{soc}",
        "[C]One two three four | [G]Two two three four | [Am]Three two three four | [F]Four two three four",
        "[D]Five two three four | [Em]Six two three four",
        "{eoc}",
      ].join("\n");
      const res = await fetch("/api/songs/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instrument: "UKULELE",
          chordProContent,
        }),
      });
      return { ok: res.ok, body: await res.json() };
    });
    expect(customSongRes.ok).toBe(true);
    const privateSongId: string = customSongRes.body.song.id;

    // 2. P0 IDOR check: User B must get 404 when posting progress to User A's private song
    const otherContext = await browser.newContext();
    try {
      const otherPage = await otherContext.newPage();
      await otherPage.goto(`${baseURL}/signup`);
      await otherPage.fill("#email", otherEmail);
      await otherPage.fill("#password", password);
      await otherPage.fill("#confirmPassword", password);
      await otherPage.click('button[type="submit"]');
      await expect(otherPage).toHaveURL(/\/onboarding/);

      const idorRes = await otherContext.request.post(
        `${baseURL}/api/songs/${privateSongId}/progress`,
        {
          data: { tempoPct: 85, incrementPlay: true },
        }
      );
      expect(idorRes.status()).toBe(404);
    } finally {
      await otherContext.close();
    }

    // 3. Open User A's 6-bar private song & verify A-B loop Up Next wraps back to Bar 1 chord (C) from Bar 4
    await page.goto(`/songs/${privateSongId}`);
    await expect(page.getByTestId("song-player-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("song-hear-chord-btn")).toBeVisible();
    await page.getByTestId("song-hear-chord-btn").click();

    await page.getByLabel("Loop Start Bar").selectOption("1");
    await page.getByLabel("Loop End Bar").selectOption("4");
    await page.getByTestId("ab-loop-toggle").click();
    await page.getByTestId("song-bar-4").click();
    await expect(page.getByText("Up Next: C")).toBeVisible();

    // Disable A-B loop so Practice Mode advances from Bar 1 -> Bar 2 -> Bar 3
    await page.getByTestId("ab-loop-toggle").click();
    await page.getByRole("button", { name: "Reset cursor to Bar 1" }).click();

    // 4. Verify Global Metronome Dock is stopped cleanly when Song Player starts (no collision)
    await page.getByTestId("metronome-dock-toggle").click();
    const metronome = page.getByRole("dialog", { name: "Precision Metronome" });
    await metronome.getByRole("button", { name: "Start", exact: true }).click();
    await expect(metronome.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
    await metronome.getByRole("button", { name: "Close Metronome" }).click();

    // 5. Switch to Practice Mode & speed up to 120% (216 BPM) so Bar 1 pauses rapidly for bar advance
    const plusTempo = page.getByRole("button", { name: "Increase tempo 5%" });
    for (let i = 0; i < 4; i++) {
      await plusTempo.click();
    }
    await page.getByRole("button", { name: "Practice Mode" }).click();
    await page.getByTestId("song-play-btn").click();

    // Wait for automatic bar-end pause after count-in + Bar 1
    await expect(page.getByTestId("practice-continue-btn")).toBeVisible({
      timeout: 25_000,
    });
    await expect(page.getByTestId("active-bar-indicator")).toContainText(
      "Bar 2 of 6"
    );

    // Re-open Metronome Dock and verify it was paused cleanly when Song Player started
    await page.getByTestId("metronome-dock-toggle").click();
    await expect(
      metronome.getByRole("button", { name: "Start", exact: true })
    ).toBeVisible();
    await metronome.getByRole("button", { name: "Close Metronome" }).click();

    // Continue onto Bar 2 -> pauses cleanly at Bar 3
    await page.getByTestId("practice-continue-btn").click();
    await expect(page.getByTestId("active-bar-indicator")).toContainText(
      "Practice Pause · Next: Bar 3 of 6",
      { timeout: 15_000 }
    );

    // Confirm User A's private song can be recommended in Daily Practice Routine
    const dailyRes = await page.evaluate(async () => {
      const r = await fetch("/api/practice/daily?instrument=UKULELE");
      return r.json();
    });
    expect(
      dailyRes.routine.blocks.some(
        (b: { type: string; config?: { songId?: string } }) =>
          b.type === "SONG" && b.config?.songId === privateSongId
      )
    ).toBe(true);
  });
});
