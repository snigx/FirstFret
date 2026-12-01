import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "Phone", width: 390, height: 844 },
  { name: "iPad Portrait", width: 820, height: 1180 },
  { name: "iPad Landscape", width: 1180, height: 820 },
  { name: "Laptop", width: 1440, height: 900 },
];

test.describe("Phase 8 — Jam Tracks, Guided Pathways, Chromagram, Solo Review & Local Looper (F16–F19)", () => {
  test("verifies /jam live chord-tone sync & persistence, F17 CAGED/Triads/Uke pathways, F18 Chromagram UI, F19 BasicPitch worker & Signalsmith looper", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const email = `phase8-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. Sign up & complete onboarding as Guitar Intermediate
    await page.goto("/signup");
    await page.fill("#email", email);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.getByRole("button", { name: /Guitar/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: /Intermediate/i }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. F16 — Interactive Jam Tracks + Live Chord-Tone Fretboard + DB Custom Preset
    await page.goto("/jam");
    await expect(page.getByText("Interactive Jam Tracks")).toBeVisible();
    await expect(
      page.getByTestId("jam-preset-preset-guitar-pop-axis")
    ).toBeVisible();
    await expect(
      page.getByTestId("jam-preset-preset-guitar-12bar-blues-a")
    ).toBeVisible();

    // Edit chart live and verify bar update + chord badge update
    await page.getByTestId("jam-chart-input").fill("Am | F | C | G");
    await expect(page.getByTestId("jam-bar-1")).toContainText("Am");
    await expect(page.getByTestId("jam-active-chord-badge")).toHaveText("Am");

    // Start & stop backing band playback cleanly
    await page.getByTestId("jam-play-toggle").click();
    await expect(page.getByTestId("jam-play-toggle")).toContainText("Stop Jam");
    await page.waitForTimeout(450);
    await page.getByTestId("jam-play-toggle").click();
    await expect(page.getByTestId("jam-play-toggle")).toContainText(
      "Play Jam Track"
    );

    // Save custom progression and confirm persistence across reload
    await page
      .getByPlaceholder("Save chart title (e.g. My Blues Turnaround)")
      .fill("Phase 8 Custom Blues");
    await page.getByTestId("save-jam-preset-btn").click();
    await expect(page.getByText(/Saved "Phase 8 Custom Blues"/i)).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("button", { name: "Phase 8 Custom Blues" })
    ).toBeVisible();

    // Responsive check on /jam across all 4 viewports
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `Overflow on /jam (${vp.name})`).toBe(false);
    }

    // 3. F17 — Guided CAGED, Triads, Blues & Intermediate Ukulele Pathways
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/learn");
    const pathways = page.getByTestId("guided-pathways-section");
    await expect(pathways).toBeVisible();
    await expect(
      page.getByTestId("pathway-card-guitar-pathway-caged-shapes")
    ).toBeVisible();
    await expect(
      page.getByTestId("pathway-card-guitar-pathway-triads-neck")
    ).toBeVisible();
    await expect(
      page.getByTestId("pathway-card-guitar-pathway-blues-soloing")
    ).toBeVisible();

    await page.getByTestId("pathway-card-guitar-pathway-caged-shapes").click();
    await expect(page.getByTestId("lesson-pathway-links")).toBeVisible();
    await expect(
      page
        .getByTestId("lesson-pathway-links")
        .getByRole("link", { name: /Open CAGED Fretboard/i })
    ).toBeVisible();
    await expect(
      page
        .getByTestId("lesson-pathway-links")
        .getByRole("link", { name: /Jam Over Pop Changes/i })
    ).toBeVisible();

    // Switch instrument to Ukulele on /learn and confirm Ukulele pathway card renders
    await page.goto("/learn");
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/me/settings") && res.status() === 200
      ),
      page
        .getByRole("group", { name: "Select Instrument" })
        .getByRole("button", { name: "Ukulele" })
        .click(),
    ]);
    await expect(
      page.getByTestId("pathway-card-uke-pathway-lowg-baritone-melody")
    ).toBeVisible();

    // Switch back to Guitar
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/me/settings") && res.status() === 200
      ),
      page
        .getByRole("group", { name: "Select Instrument" })
        .getByRole("button", { name: "Guitar" })
        .click(),
    ]);

    // 4. F18 — Open-Chord 4096-pt Chromagram Drill Tab + DB Record Logging (POST 201)
    await page.goto("/practice?tab=chord-chroma");
    await expect(page.getByTestId("chord-chroma-drill")).toBeVisible();
    await expect(
      page.getByText(/Open-Chord Chromagram Verification \(4096-pt FFT\)/i)
    ).toBeVisible();
    await page.getByRole("button", { name: "Em", exact: true }).click();
    await expect(page.getByTestId("chord-chroma-drill")).toContainText("Em");

    const [chromaRecordRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/drills/records") &&
          res.request().method() === "POST"
      ),
      page.getByTestId("chroma-log-score-btn").click(),
    ]);
    expect(chromaRecordRes.status()).toBe(201);
    await expect(page.getByTestId("chroma-saved-notice")).toBeVisible();

    // 5. F19 Part 2 — Client-Side Local MP3/WAV Slow-Downer (Signalsmith Stretch)
    await page.goto("/songs");
    await page.getByTestId("open-local-looper-link").click();
    await expect(page).toHaveURL(/\/songs\/local-looper/);
    await expect(page.getByTestId("local-looper-dropzone")).toBeVisible();

    await page.getByTestId("load-demo-wav-btn").click();
    await expect(
      page.getByText(/Loaded: Built-In Acoustic Riff Demo\.wav/i)
    ).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: "75%", exact: true }).click();
    await expect(page.getByTestId("local-looper-tempo-value")).toHaveText(
      "75%"
    );
    await page.getByTestId("local-looper-ab-toggle").click();
    await expect(page.getByTestId("local-looper-ab-toggle")).toContainText(
      "A-B Loop Active"
    );

    await page.getByTestId("local-looper-play-btn").click();
    await page.waitForTimeout(350);
    await page.getByTestId("local-looper-play-btn").click();

    // Responsive check on /songs/local-looper
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow, `Overflow on /songs/local-looper (${vp.name})`).toBe(
        false
      );
    }

    // 6. F19 Part 1 — BasicPitch Post-Take Solo-to-MIDI Review in Lazy Web Worker
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => {
      const fakeTrack = { stop: () => {} };
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: () => Promise.resolve({ getTracks: () => [fakeTrack] }),
        },
        configurable: true,
      });

      function makeSineWavBytes(freqHz: number, seconds: number): ArrayBuffer {
        const sr = 22050;
        const n = Math.floor(sr * seconds);
        const buf = new ArrayBuffer(44 + n * 2);
        const v = new DataView(buf);
        const w = (off: number, s: string) => {
          for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
        };
        w(0, "RIFF");
        v.setUint32(4, 36 + n * 2, true);
        w(8, "WAVE");
        w(12, "fmt ");
        v.setUint32(16, 16, true);
        v.setUint16(20, 1, true);
        v.setUint16(22, 1, true);
        v.setUint32(24, sr, true);
        v.setUint32(28, sr * 2, true);
        v.setUint16(32, 2, true);
        v.setUint16(34, 16, true);
        w(36, "data");
        v.setUint32(40, n * 2, true);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          const val = 0.65 * Math.sin(2 * Math.PI * freqHz * t);
          v.setInt16(44 + i * 2, Math.round(val * 24000), true);
        }
        return buf;
      }

      class MockMediaRecorder {
        state = "inactive";
        mimeType = "audio/wav";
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
          const wav = makeSineWavBytes(440, 0.9);
          const blob = new Blob([wav], { type: "audio/wav" });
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

    await page.getByTestId("journal-record-btn").click();
    await page.waitForTimeout(200);
    await page.getByTestId("journal-record-btn").click();
    await expect(page.getByTestId("analyze-pending-solo-btn")).toBeVisible();
    await page.getByTestId("analyze-pending-solo-btn").click();

    await expect(page.getByTestId("solo-midi-review-panel")).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByTestId("solo-midi-review-panel")
    ).toContainText(/notes detected/i);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
