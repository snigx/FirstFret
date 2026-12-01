import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "Phone", width: 390, height: 844, expectMobileNav: true, expectSidebar: false },
  { name: "iPad Portrait", width: 820, height: 1180, expectMobileNav: false, expectSidebar: false },
  { name: "iPad Landscape", width: 1180, height: 820, expectMobileNav: false, expectSidebar: false },
  { name: "Laptop", width: 1440, height: 900, expectMobileNav: false, expectSidebar: true },
];

test.describe("Phase 5 — Diagnostic, Ear Training, Calibration & Multi-Device Polish", () => {
  test("verifies Diagnostic Quiz, Ear Training persistence, Bluetooth calibration, and responsive layout across Phone, iPad & Laptop", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const email = `phase5-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. Sign up & run 2-Minute Diagnostic Placement Quiz in Step 3 of Onboarding
    await page.goto("/signup");
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByRole("button", { name: /Ukulele/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByTestId("toggle-diagnostic-quiz").click();
    await page.getByRole("button", { name: /Yes, slowly/i }).click();
    await page.getByRole("button", { name: /B♭ is clean/i }).click();
    await page.getByRole("button", { name: /Island Strum is solid/i }).click();
    await page.getByRole("button", { name: /Minor \(warm/i }).click();
    await page.getByRole("button", { name: /Trying simple fingerpicking/i }).click();
    await page.getByTestId("evaluate-diagnostic-btn").click();

    await expect(page.getByTestId("diagnostic-recommendation")).toContainText(
      "INTERMEDIATE"
    );

    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/Ukulele · intermediate/i)).toBeVisible();

    // 2. Ear Training 5-question round & DB persistence
    await page.goto("/ear-training");
    await expect(page.getByTestId("ear-training-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await page.getByTestId("ear-play-prompt").click();
    for (let q = 0; q < 5; q++) {
      await page.getByRole("button", { name: "Major", exact: true }).click();
      if (q < 4) {
        await page.getByRole("button", { name: "Next Question" }).click();
      }
    }
    await expect(page.getByText(/Round complete!/i)).toBeVisible();
    await expect(page.getByText("Recent Ear Training Scores")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Recent Ear Training Scores")).toBeVisible();
    await expect(page.getByText("CHORD QUALITY", { exact: true })).toBeVisible();

    // Verify switching Guitar/Ukulele updates Ear Training instrument, prompt strings, and scores cleanly
    await page
      .getByRole("group", { name: "Select Instrument" })
      .getByRole("button", { name: "Guitar" })
      .click();
    await expect(page.getByTestId("ear-training-root")).toContainText(
      "on your Guitar"
    );
    await expect(
      page.getByText("Recent Ear Training Scores")
    ).toHaveCount(0);
    await page.getByTestId("ear-play-prompt").click();

    await page
      .getByRole("group", { name: "Select Instrument" })
      .getByRole("button", { name: "Ukulele" })
      .click();
    await expect(page.getByTestId("ear-training-root")).toContainText(
      "on your Ukulele"
    );
    await expect(page.getByText("Recent Ear Training Scores")).toBeVisible();

    // 3. Bluetooth Latency Calibration on /settings
    await page.goto("/settings");
    await expect(page.getByTestId("settings-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("bluetooth-calibration-box")).toBeVisible();
    await page.getByRole("button", { name: "Play Sync Beep" }).click();
    await page.getByRole("button", { name: "Tap When Heard" }).click();
    await page.getByRole("button", { name: "Save Preferences" }).click();
    await expect(page.getByText("Preferences saved.")).toBeVisible();

    // 4. Resolve a real song URL for responsive Song Player verification
    await page.goto("/songs");
    const firstSongHref = await page
      .locator('a[data-testid^="song-card-"]')
      .first()
      .getAttribute("href");
    expect(firstSongHref).toBeTruthy();

    const routesToCheck = [
      "/dashboard",
      "/tuner",
      "/chords",
      "/fretboard",
      "/jam",
      "/practice",
      "/journal",
      "/learn",
      "/ear-training",
      "/settings",
      "/songs/local-looper",
      firstSongHref!,
    ];

    for (const route of routesToCheck) {
      await page.goto(route);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const layoutAudit = await page.evaluate(() => {
          const overflow =
            document.documentElement.scrollWidth > window.innerWidth;
          const mobileNav = document.querySelector(
            '[data-testid="mobile-bottom-nav"]'
          );
          const desktopSidebar = document.querySelector(
            '[data-testid="desktop-sidebar"]'
          );
          const isVisible = (el: Element | null) => {
            if (!el) return false;
            const style = window.getComputedStyle(el);
            return style.display !== "none" && style.visibility !== "hidden";
          };

          const smallTargets: string[] = [];
          const controls = document.querySelectorAll(
            'button, nav[data-testid="mobile-bottom-nav"] a, header a, aside a, [data-testid^="fretboard-cell-"]'
          );
          controls.forEach((ctrl) => {
            if (!isVisible(ctrl)) return;
            const rect = ctrl.getBoundingClientRect();
            if (rect.width === 0 && rect.height === 0) return;
            if (rect.width < 44 || rect.height < 44) {
              smallTargets.push(
                `${ctrl.tagName}:${ctrl.getAttribute("data-testid") || ctrl.textContent?.trim()}:${Math.round(rect.width)}x${Math.round(rect.height)}`
              );
            }
          });

          return {
            overflow,
            mobileNavVisible: isVisible(mobileNav),
            sidebarVisible: isVisible(desktopSidebar),
            smallTargets,
          };
        });

        expect(
          layoutAudit.overflow,
          `Horizontal overflow on ${route} (${vp.name})`
        ).toBe(false);
        expect(
          layoutAudit.mobileNavVisible,
          `Mobile nav visibility mismatch on ${route} (${vp.name})`
        ).toBe(vp.expectMobileNav);
        expect(
          layoutAudit.sidebarVisible,
          `Desktop sidebar visibility mismatch on ${route} (${vp.name})`
        ).toBe(vp.expectSidebar);
        expect(
          layoutAudit.smallTargets,
          `Sub-44px touch targets on ${route} (${vp.name})`
        ).toEqual([]);
      }
    }

    // Verify Mobile & iPad "More" navigation reaches Fretboard, Practice, Ear Training, and Settings
    await page.goto("/dashboard");
    for (const vp of [
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
    ]) {
      await page.setViewportSize(vp);
      await page.getByTestId("mobile-more-nav-btn").click();
      const menu = page.getByTestId("mobile-more-nav-menu");
      await expect(menu).toBeVisible();
      await expect(menu.getByRole("link", { name: "Practice", exact: true })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Jam Tracks", exact: true })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Fretboard", exact: true })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Practice Journal", exact: true })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Ear Training", exact: true })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Settings", exact: true })).toBeVisible();

      const overflowWithMenu = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflowWithMenu).toBe(false);
      await page.getByTestId("mobile-more-nav-btn").click();
      await expect(menu).toHaveCount(0);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("mobile-more-nav-btn").click();
    await page
      .getByTestId("mobile-more-nav-menu")
      .getByRole("link", { name: "Fretboard" })
      .click();
    await expect(page).toHaveURL(/\/fretboard/);
    await expect(page.getByTestId("full-neck-fretboard")).toBeVisible();

    // Verify sticky fretboard labels & non-overlapping bottom string vs fret numbers
    const fretboardAudit = await page.evaluate(() => {
      const sticky = document.querySelector('[data-testid="fretboard-sticky-labels"]');
      const stickyPos = sticky ? window.getComputedStyle(sticky).position : null;
      const svg = document.querySelector('[data-testid="full-neck-fretboard"] svg');
      const circles = Array.from(svg?.querySelectorAll("circle") ?? []);
      const maxCircleBottom = Math.max(
        0,
        ...circles
          .filter((c) => Number(c.getAttribute("r")) >= 10)
          .map((c) => c.getBoundingClientRect().bottom)
      );
      const texts = Array.from(svg?.querySelectorAll("text") ?? []).filter(
        (t) => t.textContent === "Open" || t.textContent === "1"
      );
      const minFretNumTop = Math.min(
        Infinity,
        ...texts.map((t) => t.getBoundingClientRect().top)
      );
      return { stickyPos, maxCircleBottom, minFretNumTop };
    });
    expect(fretboardAudit.stickyPos).toBe("sticky");
    expect(fretboardAudit.maxCircleBottom).toBeLessThan(fretboardAudit.minFretNumTop);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
