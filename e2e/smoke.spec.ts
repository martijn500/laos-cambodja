import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures.ts";

// A short check that this trip builds into a working site. The app itself
// is tested in full in its own (private) repo; here: does it start, does a
// day open, and is it accessible with this trip's texts and photos.
// The site is the trip's book: every address opens it on a page.

test.use({ reducedMotion: "reduce" });

const where = ".book-where";

test("the home page opens the book on its cover, with this trip's title", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.locator(where)).not.toBeEmpty();
  await expect(
    page
      .getByRole("main")
      .getByRole("heading", { name: "LAOS & CAMBODJA", exact: true }),
  ).toBeVisible();
});

test("a day page opens the book on that day, without errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // CSP violations only show up in the console
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("dag-8");
  await expect(page.locator(where)).toHaveText(/ 8 · Luang Prabang$/);
  await expect(page).toHaveTitle(/ 8: Luang Prabang/);
  expect(errors).toEqual([]);
});

test("a day in the book has no axe violations", async ({ page }) => {
  await page.goto("dag-8");
  await expect(page.locator(where)).toHaveText(/ 8 · Luang Prabang$/);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude(".maplibregl-canvas-container")
    .analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
});
