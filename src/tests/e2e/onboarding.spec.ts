import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "Phone", width: 390, height: 844, expectMobileNav: true },
  { name: "iPad Portrait", width: 820, height: 1180, expectMobileNav: false },
  { name: "iPad Landscape", width: 1180, height: 820, expectMobileNav: false },
  { name: "Laptop", width: 1440, height: 900, expectMobileNav: false },
];

test.describe("Phase 1 — Email/Password Auth, Onboarding & Responsive Layout", () => {
  test("supports signup, duplicate rejection, logout, login, and onboarding", async ({
    page,
  }) => {
    const uniqueEmail = `player-${Date.now()}@firstfret.test`;
    const password = "FirstFret2026";

    // 1. Sign up
    await page.goto("/signup");
    await page.fill("#name", "Test Player");
    await page.fill("#email", uniqueEmail);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/onboarding/);

    // 2. Complete onboarding (Ukulele High-G + Left-Handed + Beginner)
    await page.getByRole("button", { name: /Ukulele/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: /Left-Handed/i }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/Ukulele · beginner/i)).toBeVisible();
    await expect(page.getByText("Left-Handed Mode Active")).toBeVisible();

    // Persistence across reload
    await page.reload();
    await expect(page.getByText(/Ukulele · beginner/i)).toBeVisible();
    await expect(page.getByText("Left-Handed Mode Active")).toBeVisible();

    // 3. Log out and verify duplicate email signup rejection
    await page.getByRole("button", { name: /Log out/i }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/signup");
    await page.fill("#email", uniqueEmail);
    await page.fill("#password", password);
    await page.fill("#confirmPassword", password);
    await page.click('button[type="submit"]');
    await expect(page.getByTestId("auth-error")).toContainText(
      "An account with this email already exists"
    );

    // 4. Verify wrong password rejection + valid login
    await page.goto("/login");
    await page.fill("#email", uniqueEmail);
    await page.fill("#password", "WrongPass123");
    await page.click('button[type="submit"]');
    await expect(page.getByTestId("auth-error")).toContainText(
      "Invalid email or password"
    );

    await page.fill("#password", password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);

    // 5. Verify svguitar renders 4 strings in mirrored left-handed orientation on /chords and persists across reload
    await page.goto("/chords");
    const cDiagram = page.getByTestId("chord-diagram-C");
    await expect(cDiagram).toBeVisible();
    await expect(cDiagram).toHaveAttribute("data-strings", "4");
    await expect(cDiagram).toHaveAttribute("data-left-handed", "true");
    await expect(cDiagram.locator("svg")).toBeVisible();

    await page.reload();
    await expect(cDiagram).toHaveAttribute("data-strings", "4");
    await expect(cDiagram).toHaveAttribute("data-left-handed", "true");
  });

  for (const vp of VIEWPORTS) {
    test(`renders landing and auth pages with zero horizontal overflow on ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/", "/signup", "/login"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Horizontal overflow detected on ${route} (${vp.name})`).toBe(
          false
        );
      }
    });
  }
});
