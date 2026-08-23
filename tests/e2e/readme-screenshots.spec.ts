/**
 * Capture README screenshots. Run: pnpm exec playwright test tests/e2e/readme-screenshots.spec.ts --project=chromium
 */
import { test } from "@playwright/test";
import path from "node:path";

const OUT = path.join(process.cwd(), "docs", "screenshots");

test.describe("README screenshots", () => {
  test("capture map, search, and parcel detail", async ({ page }) => {
    test.setTimeout(120000);

    await page.goto("/");
    await page.locator(".maplibregl-canvas").waitFor({ state: "visible", timeout: 30000 });
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: path.join(OUT, "map-overview.png"),
      fullPage: false,
    });

    const search = page.getByLabel("Search property");
    await search.fill("united states");
    await page.getByRole("listbox").waitFor({ state: "visible", timeout: 15000 });
    await page.screenshot({
      path: path.join(OUT, "search-results.png"),
      fullPage: false,
    });

    await page.getByRole("option").first().click();
    await page.getByRole("complementary", { name: "Parcel details" }).waitFor({
      state: "visible",
      timeout: 15000,
    });
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(OUT, "parcel-detail.png"),
      fullPage: false,
    });

    await page.getByRole("button", { name: "Improved", exact: true }).click();
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(OUT, "cohort-filter.png"),
      fullPage: false,
    });
  });

  test("capture mobile parcel panel", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile project only");
    test.setTimeout(120000);

    await page.goto("/?parcel=org-calais-29070-037-256");
    await page.getByRole("complementary", { name: "Parcel details" }).waitFor({
      state: "visible",
      timeout: 30000,
    });
    await page.waitForTimeout(1500);
    await page.screenshot({
      path: path.join(OUT, "mobile-parcel.png"),
      fullPage: false,
    });
  });
});
