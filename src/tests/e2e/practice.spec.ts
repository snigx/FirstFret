import { expect, test } from "@playwright/test";

test.describe("Phase 3 — Chord/Scale Library & Daily Practice Engine", () => {
  test("persists One-Minute Changes (20 switches) and SkillMastery across reload and Dashboard", async ({
    page,
  }) => {
    const email = `omc-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // Sign up & complete Ukulele onboarding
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

    // Open OMC drill (C <-> F)
    await page.goto("/practice?tab=omc");
    await expect(page.getByTestId("practice-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("omc-start-btn")).toBeVisible();
    await page.getByRole("button", { name: "C ↔ F" }).click();
    await page.getByTestId("omc-start-btn").click();

    // Simulate 20 chord switches rapidly (<300ms apart) and verify timer still counts down
    await expect(page.getByTestId("omc-timer")).toHaveText("1:00");
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Space");
      await page.waitForTimeout(250);
    }
    await expect
      .poll(async () => {
        const txt = await page.getByTestId("omc-timer").innerText();
        return Number(txt.split(":")[1]);
      })
      .toBeLessThan(60);

    for (let i = 8; i < 20; i++) {
      await page.keyboard.press("Space");
    }
    await expect(page.getByTestId("omc-score")).toHaveText("20");

    // End & save drill
    await page.getByTestId("omc-save-btn").click();
    await expect(page.getByTestId("omc-saved-banner")).toContainText(
      "Saved 20 changes/min"
    );

    // Check Routine Runner contextual launcher & Perfect Fast BPM bar
    await page.getByRole("tab", { name: "Daily Routine" }).click();
    await page.getByRole("button", { name: /Start Today's Routine/i }).click();
    const launcher = page.getByTestId("routine-block-launchers");
    await expect(launcher).toBeVisible();
    await page.getByRole("button", { name: "Next Block" }).click();
    await expect(launcher.getByRole("button", { name: /Launch OMC/i })).toBeVisible();
    await launcher.getByRole("button", { name: /Launch OMC/i }).click();
    await page.getByRole("button", { name: "Perfect Fast" }).click();
    await expect(page.getByTestId("perfect-fast-bpm-bar")).toBeVisible();

    // Reload /practice and verify personal best persisted
    await page.reload();
    await expect(page.getByText("20 / min")).toBeVisible();

    // Verify Dashboard shows SkillMastery and DrillRecord
    await page.goto("/dashboard");
    const masteryPanel = page.getByTestId("dashboard-mastery");
    await expect(masteryPanel).toContainText("One-Minute Changes (C ↔ F)");
    await expect(masteryPanel).toContainText("20 / min");
  });

  test("renders Chords (High-G vs Low-G audio specs), Fretboard, and zero overflow across Phone, iPad, Laptop", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/chords");
    await expect(page.getByTestId("chords-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await page.getByRole("button", { name: "Ukulele" }).click();

    const cCard = page.getByTestId("chord-card-C");
    await expect(cCard).toBeVisible();
    await expect(cCard).toContainText("G4");

    await page.getByLabel("Chord Tuning").selectOption("uke-low-g");
    await expect(cCard).toContainText("G3");

    // Strum & Arpeggiate playback
    await cCard.getByRole("button", { name: "Strum" }).click();
    await cCard.getByRole("button", { name: "Arpeggiate" }).click();

    // Guest clicking "I Know This" gets free-account prompt modal
    await page.getByTestId("known-toggle-C").click();
    await expect(page.getByRole("dialog", { name: "Create free account" })).toContainText(
      "100% free forever"
    );
    await page.getByRole("button", { name: "Close modal" }).click();

    // Guest navigation Chords (Ukulele Low-G selected) -> Scale Fretboard preserves Ukulele & tuning + consistent GuestHeader
    await page.getByTestId("chords-to-fretboard-link").click();
    await expect(page).toHaveURL(/\/fretboard/);
    await expect(page.getByTestId("full-neck-fretboard")).toContainText("A4");
    await expect(page.getByTestId("fretboard-sticky-labels")).toContainText("G3");
    const guestNav = page.getByRole("navigation", { name: "Guest Navigation" });
    await expect(guestNav.getByRole("link", { name: "Tuner" })).toBeVisible();
    await expect(guestNav.getByRole("link", { name: "Chords" })).toBeVisible();
    await expect(guestNav.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(guestNav.getByRole("link", { name: "Start Free" })).toBeVisible();

    // Check /chords and /fretboard zero horizontal overflow across viewports
    for (const route of ["/chords", "/fretboard"]) {
      await page.goto(route);
      for (const vp of [
        { width: 390, height: 844 },
        { width: 820, height: 1180 },
        { width: 1180, height: 820 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(vp);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Horizontal overflow on ${route} at ${vp.width}x${vp.height}`).toBe(
          false
        );
      }
    }

    expect(consoleErrors).toEqual([]);
  });
});
