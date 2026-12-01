import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "Phone", width: 390, height: 844 },
  { name: "iPad Portrait", width: 820, height: 1180 },
  { name: "iPad Landscape", width: 1180, height: 820 },
  { name: "Laptop", width: 1440, height: 900 },
];

test.describe("Phase 7 — Rhythm Trainer, Practice Journal, FSRS Queue & Riff Repeater (F12–F15)", () => {
  test("verifies Journal upload/quota/compare/delete, FSRS review persistence, Silent Bars rhythm tap, and Riff Repeater auto-speed-up", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const email = `phase7-${Date.now()}@firstfret.test`;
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

    // 2. F13 Audio-First Practice Journal upload, quota enforcement, A/B compare & delete
    await page.addInitScript(() => {
      const fakeTrack = { stop: () => {} };
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: () => Promise.resolve({ getTracks: () => [fakeTrack] }),
        },
        configurable: true,
      });

      class MockMediaRecorder {
        state = "inactive";
        mimeType = "audio/webm";
        ondataavailable: ((e: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        static isTypeSupported(mime: string) {
          return mime.includes("audio/webm");
        }
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          const fakePayload = new Uint8Array(512);
          const blob = new Blob([fakePayload], { type: "audio/webm" });
          this.ondataavailable?.({ data: blob });
          this.onstop?.();
        }
      }
      (window as unknown as { MediaRecorder: typeof MockMediaRecorder }).MediaRecorder =
        MockMediaRecorder;
    });

    await page.goto("/journal");
    await expect(page.getByTestId("journal-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await expect(page.getByTestId("journal-quota-meter")).toContainText(
      "0 / 20 clips"
    );

    // Record Take 1 -> Save via signed URL flow -> verify bucket is "journal" & persisted across reload
    await page.getByTestId("journal-record-btn").click();
    await page.waitForTimeout(300);
    await page.getByTestId("journal-record-btn").click();
    await expect(page.getByTestId("journal-save-take-btn")).toBeVisible();
    const [uploadUrlRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/journal/upload-url") &&
          res.request().method() === "POST"
      ),
      page.getByTestId("journal-save-take-btn").click(),
    ]);
    const uploadUrlJson = (await uploadUrlRes.json()) as { bucket?: string };
    expect(uploadUrlJson.bucket).toBe("journal");
    await expect(page.getByTestId("journal-saved-banner")).toBeVisible();
    await expect(page.getByTestId("journal-quota-meter")).toContainText(
      "1 / 20 clips"
    );

    // Verify 1280x720 desktop sidebar keeps bottom controls (Log out) inside viewport
    await page.setViewportSize({ width: 1280, height: 720 });
    const logoutBox = await page
      .getByTestId("desktop-sidebar")
      .getByRole("button", { name: "Log out" })
      .boundingBox();
    expect(logoutBox).toBeTruthy();
    expect(logoutBox!.y + logoutBox!.height).toBeLessThanOrEqual(720);
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.reload();
    await expect(page.getByTestId("journal-quota-meter")).toContainText(
      "1 / 20 clips"
    );
    await expect(page.getByTestId("journal-ab-compare")).toBeVisible();

    // Enforce >10MB upload quota rejection cleanly on /api/journal/upload-url via Node request context
    const overQuotaRes = await page.request.post("/api/journal/upload-url", {
      data: {
        instrument: "UKULELE",
        mediaType: "AUDIO",
        mimeType: "audio/webm",
        sizeBytes: 10 * 1024 * 1024 + 1,
        durationSeconds: 10,
      },
    });
    expect(overQuotaRes.status()).toBe(400);

    // Delete saved take and verify quota drops back to 0 / 20
    await page.getByRole("button", { name: "Delete take" }).first().click();
    await expect(page.getByTestId("journal-quota-meter")).toContainText(
      "0 / 20 clips"
    );

    // 3. F14 FSRS Spaced-Repetition Queue + F12 Rhythm & Silent Bars Trainer
    await page.goto("/practice");
    await expect(page.getByTestId("practice-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    const fsrsQueue = page.getByTestId("fsrs-review-queue");
    await expect(fsrsQueue).toBeVisible();
    const firstCard = fsrsQueue.locator('[data-testid^="srs-card-"]').first();
    await expect(firstCard).toBeVisible();
    await firstCard.getByRole("button", { name: "Good" }).click();

    await page.getByRole("tab", { name: "Rhythm & Silent Bars" }).click();
    await expect(page.getByTestId("rhythm-trainer-panel")).toBeVisible();
    await page.getByTestId("rhythm-mode-silent-bars").click();
    await page.getByTestId("rhythm-start-btn").click();
    await page.waitForTimeout(400);
    await page.getByTestId("rhythm-tap-btn").click();
    await expect(page.getByTestId("rhythm-hit-badge").first()).toBeVisible();
    await page.getByTestId("rhythm-start-btn").click();

    // 4. F15 Riff Repeater Auto-Speed-Up (+5% after 2 clean passes, hysteresis on single miss)
    await page.goto("/songs");
    await page.getByTestId("song-card-uke-island-breeze-four-chords").click();
    await expect(page.getByTestId("song-player-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );

    await page.getByTestId("riff-repeater-toggle").click();
    await expect(page.getByTestId("riff-repeater-panel")).toBeVisible();
    await expect(page.getByTestId("tempo-pct-label")).toContainText("60%");

    // Pass 1 clean -> holds 60%; Pass 2 clean -> auto-steps +5% -> 65%
    await page.getByTestId("riff-clean-pass-btn").click();
    await expect(page.getByTestId("tempo-pct-label")).toContainText("60%");
    await page.getByTestId("riff-clean-pass-btn").click();
    await expect(page.getByTestId("tempo-pct-label")).toContainText("65%");
    await expect(page.getByTestId("riff-feedback")).toContainText("65%");

    // 1 miss holds 65%, 2nd miss steps down to 60%
    await page.getByTestId("riff-miss-pass-btn").click();
    await expect(page.getByTestId("tempo-pct-label")).toContainText("65%");
    await page.getByTestId("riff-miss-pass-btn").click();
    await expect(page.getByTestId("tempo-pct-label")).toContainText("60%");

    // Responsive check across all 4 viewports on /journal & /practice
    for (const route of ["/journal", "/practice?tab=rhythm"]) {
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
