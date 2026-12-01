import { expect, test } from "@playwright/test";

test.describe("Round 3 Review — Crash Guards, Performance, Switchers, Chord Sorting & Settings UX", () => {
  test("verifies Beginner Guitar lesson/VexFlow TAB, Campfire Sunrise song, deduplicated switchers, sorted Chord Library & Settings collapse", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const email = `round3-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. Fast signup & onboarding as Guitar Beginner
    await page.goto("/signup");
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByRole("button", { name: /Guitar/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: /Beginner/i }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. P0 Regression: Open "Your First Two Chords: Em & A" -> verify chord diagrams + VexFlow TAB SVG
    await page.goto("/learn");
    await page.getByRole("link", { name: /Start Lesson/i }).click();
    await expect(page).toHaveURL(/\/learn\/guitar\//);
    await expect(
      page.getByRole("heading", { name: /Your First Two Chords: Em & A/i })
    ).toBeVisible();
    await expect(page.getByTestId("chord-diagram-Em").locator("svg")).toBeVisible();
    await expect(page.getByTestId("chord-diagram-A").locator("svg")).toBeVisible();
    await expect(page.getByTestId("vex-tab-snippet").locator("svg")).toBeVisible();

    // 3. P0 Regression: Open "Campfire Sunrise (2-Chord Starter)" from /songs -> verify bar grid & chord diagrams
    await page.goto("/songs");
    await page.getByRole("link", { name: /Campfire Sunrise/i }).click();
    await expect(page).toHaveURL(/\/songs\//);
    await expect(
      page.getByRole("heading", { name: /Campfire Sunrise/i })
    ).toBeVisible();
    await expect(page.getByTestId("song-bar-1")).toBeVisible();
    await expect(
      page.locator('[data-testid^="chord-diagram-"] svg').first()
    ).toBeVisible();

    // 4. P2 #3 & #5: Signed-in /chords hides duplicate switcher & displays Beginner Essentials first
    await page.goto("/chords");
    await expect(page.getByTestId("chords-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(
      page.getByRole("group", { name: "Chord Library Instrument" })
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Guitar Chord Library" })
    ).toBeVisible();
    await expect(page.getByTestId("chord-essentials-section")).toBeVisible();
    const essentialCardIds = await page
      .locator('[data-testid="chord-essentials-section"] [data-testid^="chord-card-"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
    expect(essentialCardIds).toEqual([
      "chord-card-G",
      "chord-card-C",
      "chord-card-D",
      "chord-card-E",
      "chord-card-A",
      "chord-card-Em",
      "chord-card-Am",
      "chord-card-Dm",
    ]);

    // Test Show More pagination & Category pills
    await expect(page.getByTestId("load-more-chords-btn")).toBeVisible();
    await page.getByTestId("load-more-chords-btn").click();
    await page.getByRole("tab", { name: "7th & Jazz" }).click();
    await expect(page.getByTestId("chord-card-Cmaj7")).toBeVisible();

    // 5. P2 #3: Signed-in /fretboard hides duplicate switcher
    await page.goto("/fretboard");
    await expect(
      page.locator("main").getByRole("button", { name: "Ukulele", exact: true })
    ).toHaveCount(0);

    // 6. P2 #6: Settings Change Password collapsed behind button + Show/Hide toggles
    await page.goto("/settings");
    await expect(page.getByTestId("settings-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("password-security-card")).toBeVisible();
    await expect(page.getByTestId("change-password-form")).toHaveCount(0);

    await page.getByTestId("open-change-password-btn").click();
    await expect(page.getByTestId("change-password-form")).toBeVisible();
    await expect(page.locator("#currentPassword")).toHaveAttribute("type", "password");
    await page
      .getByTestId("change-password-form")
      .getByRole("button", { name: "Show password" })
      .first()
      .click();
    await expect(page.locator("#currentPassword")).toHaveAttribute("type", "text");

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByTestId("change-password-form")).toHaveCount(0);
    await expect(page.getByTestId("password-security-card")).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
