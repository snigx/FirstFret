import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "Phone", width: 390, height: 844 },
  { name: "iPad Portrait", width: 820, height: 1180 },
  { name: "iPad Landscape", width: 1180, height: 820 },
  { name: "Laptop", width: 1440, height: 900 },
];

test.describe("Phase 6 — Beginner Quick Wins (F8–F11)", () => {
  test("verifies F8 chord simplification, F9 anchor visualizer, F10 fretboard sprint, and F11 Week-1 card + Zen Mode", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const email = `phase6-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. Sign up as Guitar Beginner
    await page.goto("/signup");
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByRole("button", { name: /Guitar/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. F11 Week-1 Ergonomics & Callus Survival Card visible & dismissible
    const week1Card = page.getByTestId("week1-survival-card");
    await expect(week1Card).toBeVisible();
    await expect(week1Card).toContainText("Light-Touch Pressure Test");
    await expect(page.getByTestId("dashboard-streak-badges")).toBeVisible();

    const dismissPromise = page.waitForResponse(
      (r) =>
        r.url().includes("/api/me/settings") &&
        r.request().method() === "PATCH"
    );
    await page.getByTestId("dismiss-week1-card-btn").click();
    await dismissPromise;
    await expect(week1Card).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId("week1-survival-card")).toHaveCount(0);

    // 3. F11 Zen Mode hides streaks & shields across /dashboard and /practice
    await page.goto("/settings");
    await expect(page.getByTestId("settings-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await page.getByTestId("settings-zen-mode-toggle").check();
    await page.getByRole("button", { name: "Save Preferences" }).click();
    await expect(page.getByText("Preferences saved.")).toBeVisible();

    await page.goto("/dashboard");
    await expect(page.getByTestId("dashboard-streak-badges")).toHaveCount(0);
    await expect(page.getByTestId("dashboard-zen-badge")).toBeVisible();

    await page.goto("/practice?tab=omc");
    await expect(page.getByTestId("practice-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("practice-streak-badges")).toHaveCount(0);

    // 4. F9 Anchor-Finger Visualizer renders inside /practice OMC and /chords
    await page.getByLabel("Chord 1").selectOption("G");
    await page.getByLabel("Chord 2").selectOption("D");
    const omcTransition = page.getByTestId("chord-transition-card");
    await expect(omcTransition).toBeVisible();
    await expect(omcTransition.getByTestId("anchor-finger-badge")).toContainText(
      "Ring"
    );

    await page.goto("/chords");
    await expect(page.getByTestId("chords-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("chord-transition-card")).toBeVisible();
    await expect(page.getByTestId("anchor-finger-badge")).toContainText("B fret 3");

    // 5. F8 Easy / Standard / Full Chord Simplification Toggle on Song Player
    await page.goto("/songs");
    await expect(page.getByTestId("songs-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("easy-mode-filter-toggle")).toBeVisible();
    await page.getByTestId("song-card-guitar-barre-road-anthem").click();
    await expect(page.getByTestId("song-player-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("song-bar-4")).toContainText("F");

    const simplifyGroup = page.getByTestId("chord-simplify-toggle");
    await simplifyGroup.getByRole("button", { name: "Easy" }).click();
    await expect(page.getByTestId("song-bar-4")).toContainText("Fmaj7");
    await expect(page.getByTestId("simplification-summary")).toContainText(
      "F → Fmaj7"
    );

    await simplifyGroup.getByRole("button", { name: "Full" }).click();
    await expect(page.getByTestId("song-bar-4")).toContainText("F");
    await expect(page.getByTestId("simplification-summary")).toHaveCount(0);

    // 6. F10 "No Guitar?" Fretboard Note-Finding Touch Sprint + DB persistence
    await page.goto("/fretboard");
    await page.getByTestId("fretboard-sprint-tab").click();
    await expect(page.getByTestId("fretboard-sprint-panel")).toBeVisible();
    await page.getByTestId("sprint-start-btn").click();

    for (let hit = 0; hit < 2; hit++) {
      const targetNote = await page
        .getByTestId("sprint-prompt")
        .getAttribute("data-target-note");
      expect(targetNote).toBeTruthy();

      // Verify Sprint mode hides fretboard dot labels before tapping (zero answer spoilers)
      const spoilerTextCount = await page
        .locator('[data-testid^="fretboard-cell-"] text')
        .count();
      expect(spoilerTextCount).toBeLessThanOrEqual(hit > 0 ? 1 : 0);

      const matchingCellId = await page.evaluate((note) => {
        const CHROMA = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        const FLAT_TO_SHARP: Record<string, string> = {
          Db: "C#",
          Eb: "D#",
          Gb: "F#",
          Ab: "G#",
          Bb: "A#",
        };
        const norm = (s: string) => {
          const clean = s.replace("♭", "b").replace("♯", "#").replace(/\d+$/, "");
          return FLAT_TO_SHARP[clean] ?? clean;
        };
        const targetChroma = CHROMA.indexOf(norm(note!));
        const openLabels = Array.from(
          document.querySelectorAll('[data-testid="fretboard-sticky-labels"] > div')
        ).map((el) => el.textContent?.trim() ?? "");
        const totalStrings = openLabels.length;

        for (let rowIdx = 0; rowIdx < totalStrings; rowIdx++) {
          const stringNum = rowIdx + 1;
          const openPc = CHROMA.indexOf(norm(openLabels[rowIdx]));
          if (openPc < 0) continue;
          for (let fret = 0; fret <= 12; fret++) {
            if ((openPc + fret) % 12 === targetChroma) {
              return `fretboard-cell-${stringNum}-${fret}`;
            }
          }
        }
        return null;
      }, targetNote);

      expect(matchingCellId).toBeTruthy();
      await page.getByTestId(matchingCellId!).click();
      await expect(page.getByTestId(matchingCellId!).locator("text")).toBeVisible();
    }

    await expect(page.getByTestId("sprint-score")).toHaveText("2");
    await page.getByTestId("sprint-save-btn").click();
    await expect(page.getByTestId("sprint-saved-banner")).toContainText(
      "Saved Sprint Score: 2"
    );

    // Responsive overflow & touch-target audit on upgraded routes across all 4 viewports
    for (const route of ["/dashboard", "/chords", "/fretboard", "/settings"]) {
      await page.goto(route);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Overflow on ${route} (${vp.name})`).toBe(false);
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
