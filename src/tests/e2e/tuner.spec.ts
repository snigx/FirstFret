import fs from "fs";
import path from "path";
import { chromium, expect, test } from "@playwright/test";

const FIXTURE_DIR = path.resolve(process.cwd(), "src/tests/e2e/.fixtures");

function writeSineWav(filePath: string, frequencyHz: number, durationSec = 3, sampleRate = 48000) {
  const numSamples = Math.floor(durationSec * sampleRate);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF WAVE header
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  const amplitude = 0.55;
  for (let i = 0; i < numSamples; i++) {
    const fadeSamples = Math.floor(0.005 * sampleRate);
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > numSamples - fadeSamples) env = (numSamples - i) / fadeSamples;

    const sample =
      amplitude * env * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
    const pcm = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
    buffer.writeInt16LE(pcm, 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

test.describe("Phase 2 — Guitar & Ukulele Tuner + Precision Metronome", () => {
  const wavE2 = path.join(FIXTURE_DIR, "e2-82.41hz.wav");
  const wavG4 = path.join(FIXTURE_DIR, "g4-392.00hz.wav");
  const wavG3 = path.join(FIXTURE_DIR, "g3-196.00hz.wav");

  test.beforeAll(() => {
    fs.mkdirSync(FIXTURE_DIR, { recursive: true });
    writeSineWav(wavE2, 82.41);
    writeSineWav(wavG4, 392.0);
    writeSineWav(wavG3, 196.0);
  });

  test("detects Guitar E2 (82.41 Hz) within ±5 cents and shows In Tune!", async ({
    baseURL,
  }) => {
    const browser = await chromium.launch({
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        `--use-file-for-fake-audio-capture=${wavE2}`,
      ],
    });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`${baseURL}/tuner`);
      await expect(page.getByTestId("tuner-root")).toHaveAttribute("data-hydrated", "true");

      await expect(page.getByTestId("headstock-guitar")).toBeVisible();
      const micToggle = page.getByTestId("tuner-mic-toggle");
      if ((await micToggle.innerText()).includes("Tap to Start")) {
        await micToggle.click();
      }

      await expect(page.getByTestId("tuner-note")).toHaveText("E2");
      await expect(page.getByTestId("tuner-guidance")).toContainText(/IN TUNE/i);

      const centsText = await page.getByTestId("tuner-cents").innerText();
      const centsNum = parseInt(centsText, 10);
      expect(Math.abs(centsNum)).toBeLessThanOrEqual(5);

      await page.getByTestId("tuner-mic-toggle").click();
      await expect(page.getByTestId("tuner-mic-toggle")).toContainText(
        "Tap to Start Tuning"
      );
    } finally {
      await browser.close();
    }
  });

  test("detects Ukulele G4 (392.00 Hz) in High-G preset within ±5 cents", async ({
    baseURL,
  }) => {
    const browser = await chromium.launch({
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        `--use-file-for-fake-audio-capture=${wavG4}`,
      ],
    });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`${baseURL}/tuner`);
      await expect(page.getByTestId("tuner-root")).toHaveAttribute("data-hydrated", "true");

      await page.getByRole("button", { name: "Ukulele" }).click();
      await expect(page.getByTestId("headstock-ukulele")).toBeVisible();
      await expect(page.getByTestId("tuning-preset-select")).toHaveValue(
        "uke-standard"
      );

      const micToggle = page.getByTestId("tuner-mic-toggle");
      if ((await micToggle.innerText()).includes("Tap to Start")) {
        await micToggle.click();
      }
      await expect(page.getByTestId("tuner-note")).toHaveText("G4");
      await expect(page.getByTestId("tuner-guidance")).toContainText(/IN TUNE/i);

      const centsText = await page.getByTestId("tuner-cents").innerText();
      const centsNum = parseInt(centsText, 10);
      expect(Math.abs(centsNum)).toBeLessThanOrEqual(5);
    } finally {
      await browser.close();
    }
  });

  test("triggers Low-G Octave Warning when G3 (196.00 Hz) is played into uke-standard", async ({
    baseURL,
  }) => {
    const browser = await chromium.launch({
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        `--use-file-for-fake-audio-capture=${wavG3}`,
      ],
    });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`${baseURL}/tuner`);
      await expect(page.getByTestId("tuner-root")).toHaveAttribute("data-hydrated", "true");

      await page.getByRole("button", { name: "Ukulele" }).click();
      const micToggle = page.getByTestId("tuner-mic-toggle");
      if ((await micToggle.innerText()).includes("Tap to Start")) {
        await micToggle.click();
      }

      await expect(page.getByTestId("octave-warning")).toBeVisible();
      await expect(page.getByTestId("octave-warning")).toContainText(
        "Detected Low-G (G3)"
      );
    } finally {
      await browser.close();
    }
  });

  test("handles denied mic permission gracefully, supports Metronome dock, and has zero overflow across viewports", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: () =>
            Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
        },
        configurable: true,
      });
    });

    await page.goto("/tuner");
    await expect(page.getByTestId("tuner-root")).toHaveAttribute("data-hydrated", "true");
    await page.getByTestId("tuner-mic-toggle").click();
    await expect(page.getByTestId("mic-fallback")).toBeVisible();

    // Tapping a peg plays ear tone and shows dismissible locked string chip in headstock header
    await page.getByTestId("peg-string-6").click();
    await expect(page.getByTestId("locked-string-chip")).toContainText("Locked: E2");

    // 3x3 vs 6-in-line headstock layout toggle works cleanly
    await page.getByRole("button", { name: "6-in-line", exact: true }).click();
    await page.getByRole("button", { name: "3x3", exact: true }).click();

    // Metronome dock opens and runs cleanly
    await page.getByTestId("metronome-dock-toggle").click();
    const metronome = page.getByRole("dialog", { name: "Precision Metronome" });
    await expect(metronome).toBeVisible();
    await metronome.getByRole("button", { name: "Increase BPM by 5" }).click();
    await expect(metronome).toContainText("95");
    await metronome.getByRole("button", { name: "Start", exact: true }).click();
    await expect(metronome.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
    await metronome.getByRole("button", { name: "Stop", exact: true }).click();
    await metronome.getByRole("button", { name: "Close Metronome" }).click();

    // Multi-device responsive zero-overflow check on /tuner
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
      expect(overflow, `Overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
  });

  test("preserves saved Low-G tuning across instrument switches and aborts mid-startup mic cleanly", async ({
    page,
  }) => {
    const email = `tuner-switch-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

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

    await page.goto("/tuner");
    await expect(page.getByTestId("tuner-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );

    // Signed-in /tuner hides duplicate in-page instrument switcher and updates dynamic title via sidebar switcher
    await expect(
      page.getByRole("group", { name: "Tuner Instrument" })
    ).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Guitar Tuner" })).toBeVisible();

    await page.getByRole("group", { name: "Select Instrument" }).getByRole("button", { name: "Ukulele" }).click();
    await expect(page.getByRole("heading", { name: "Ukulele Tuner" })).toBeVisible();
    const savePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/me/profile/ukulele") &&
        res.request().method() === "PATCH"
    );
    await page.getByTestId("tuning-preset-select").selectOption("uke-low-g");
    await savePromise;

    const guitarSave = page.waitForResponse(
      (res) =>
        res.url().includes("/api/me/settings") &&
        res.request().method() === "PATCH"
    );
    await page.getByRole("group", { name: "Select Instrument" }).getByRole("button", { name: "Guitar" }).click();
    await guitarSave;
    await expect(page.getByTestId("tuning-preset-select")).toHaveValue(
      "guitar-standard"
    );

    // Reload while Guitar is active, then switch via sidebar Instrument Switcher to Ukulele
    await page.reload();
    await expect(page.getByTestId("tuner-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    await page
      .getByRole("group", { name: "Select Instrument" })
      .getByRole("button", { name: "Ukulele" })
      .click();
    await expect(page.getByTestId("tuning-preset-select")).toHaveValue(
      "uke-low-g"
    );

    // Mid-startup mic cancellation on SPA unmount must stop late-resolved MediaStreamTracks
    await page.addInitScript(() => {
      (window as unknown as { __abortedTrackStopped: boolean }).__abortedTrackStopped =
        false;
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: () =>
            new Promise((resolve) => {
              const fakeTrack = {
                stop: () => {
                  (
                    window as unknown as { __abortedTrackStopped: boolean }
                  ).__abortedTrackStopped = true;
                },
              };
              (window as unknown as { __resolveGUM?: () => void }).__resolveGUM =
                () => resolve({ getTracks: () => [fakeTrack] });
            }),
        },
        configurable: true,
      });
    });

    await page.reload();
    await expect(page.getByTestId("tuner-root")).toHaveAttribute(
      "data-hydrated",
      "true"
    );
    const micBtn = page.getByTestId("tuner-mic-toggle");
    if ((await micBtn.innerText()).includes("Tap to Start")) {
      await micBtn.click();
    }
    // Navigate client-side (SPA transition keeps window alive while TunerClient unmounts)
    await page
      .getByTestId("desktop-sidebar")
      .getByRole("link", { name: "Chords" })
      .click();
    await expect(page).toHaveURL(/\/chords/);

    // Now resolve getUserMedia strictly after unmount and confirm track cleanup
    await page.evaluate(() => {
      (window as unknown as { __resolveGUM?: () => void }).__resolveGUM?.();
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __abortedTrackStopped: boolean })
              .__abortedTrackStopped
        )
      )
      .toBe(true);
  });
});
