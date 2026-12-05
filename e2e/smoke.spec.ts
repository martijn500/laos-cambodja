import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "./fixtures.ts";

// A short check that this trip builds into a working site. The app itself
// is tested in full in its own (private) repo; here: does the book open,
// does a day's link open that day, and is it accessible with this trip's
// texts and photos.

test.use({ reducedMotion: "reduce" });

/** "DAG 8 · Luang Prabang": the page's name under the book */
const where = (page: Page) => page.locator(".book-where");

/** Uncaught errors and CSP violations (the browser only logs those) */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

/** Wait until every animation that ends has ended (before an axe scan) */
async function animationsDone(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== "running" ||
          !(animation.timeline instanceof DocumentTimeline) ||
          animation.effect?.getComputedTiming().iterations === Infinity,
      ),
  );
}

async function scan(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    // MapLibre's canvas and tiles are third-party
    .exclude(".maplibregl-canvas-container")
    .analyze();
  return violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
  );
}

test("the home page opens the book on its cover with this trip's title", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("./");
  await expect(where(page)).toHaveText("OMSLAG");
  await expect(
    page.getByRole("region", { name: "Omslag" }).getByRole("heading"),
  ).toContainText("LAOS");
  await expect(page).toHaveTitle(/Laos & Cambodja/i);
  expect(errors).toEqual([]);
});

test("a day's link opens the book on that day, without errors", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto("dag-8");
  await expect(where(page)).toHaveText(/^DAG 8 · /);
  await expect(page).toHaveTitle(/^Dag 8: /);
  expect(errors).toEqual([]);
});

test("the cover and a day have no axe violations", async ({ page }) => {
  await page.goto("./");
  await expect(where(page)).toHaveText("OMSLAG");
  await animationsDone(page);
  expect(await scan(page)).toEqual([]);
  await page.goto("dag-8");
  await expect(where(page)).toHaveText(/^DAG 8 · /);
  await animationsDone(page);
  expect(await scan(page)).toEqual([]);
});
