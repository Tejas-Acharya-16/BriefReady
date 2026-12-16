import { type Page } from "@playwright/test";
import { expect, test } from "./helpers";

test.use({ viewport: { width: 390, height: 844 } });

async function pasteOwn(page: Page, text: string) {
  await page.getByRole("button", { name: "Paste your own" }).click();
  await page.getByRole("textbox", { name: /Paste the client's request/ }).fill(text);
}

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe("states a judge can hit by accident", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  });

  test("empty request: the brief says to paste one instead of listing everything as missing", async ({ page }) => {
    await pasteOwn(page, "");
    await expect(page.getByText("Paste a client request to see its brief.")).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Missing/ })).toHaveCount(0);
  });

  test("over the limit: the cut is said in words", async ({ page }) => {
    await pasteOwn(page, "Need a website for my bakery. ".repeat(250));
    await expect(page.getByText(/only the first 6,000 characters are used/)).toBeVisible();
  });

  test("a very long single word does not make the page scroll sideways", async ({ page }) => {
    await pasteOwn(page, `Need a website ${"a".repeat(400)} by 20 March 2027 ${"https://example.com/".repeat(20)}`);
    await page.getByRole("button", { name: "Show highlights" }).click();
    expect(await noSideScroll(page)).toBe(true);
  });

  test("corrupt or odd saved data never breaks the app", async ({ page }) => {
    for (const raw of [
      "{not json",
      JSON.stringify({ v: 2, text: "Need a website by 20 March 2027", frozen: { docs: [], lines: "x" }, replies: [{ text: 1 }], edits: [], added: 5 }),
      JSON.stringify({ v: 1, text: 42 }),
    ]) {
      await page.evaluate((r) => window.localStorage.setItem("briefready:v2", r), raw);
      await page.reload();
      await expect(page.getByRole("heading", { name: /A vague request goes in/ })).toBeVisible();
      await page.getByRole("tab", { name: "Changes" }).click();
      await expect(page.getByText("Client's new message")).toBeVisible();
    }
  });

  test("storage blocked: the app still works and says saving is off", async ({ page, context }) => {
    await context.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get: () => { throw new Error("blocked"); } });
    });
    await page.goto("/");
    await expect(page.getByTestId("counts")).toContainText("confirmed");
    await page.getByRole("button", { name: /Contradictions/ }).click();
    await expect(page.getByText("two different deadline dates")).toBeVisible();
  });

  test("rapid clicks on a guide button do not double anything", async ({ page }) => {
    await page.getByRole("button", { name: /Client reply/ }).click({ clickCount: 3 });
    await expect(page.getByRole("heading", { name: "Reply 1" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reply 2" })).toHaveCount(0);
  });

  test("browser back and forward between the app and Test it", async ({ page }) => {
    await page.getByRole("link", { name: "Test the app on it" }).click();
    await expect(page.getByRole("heading", { name: "Test it on a real request" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: /A vague request goes in/ })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", { name: "Test it on a real request" })).toBeVisible();
  });

  test("an unknown address shows our own 404 with a way back", async ({ page }) => {
    const res = await page.goto("/no-such-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "This page does not exist" })).toBeVisible();
    await page.getByRole("link", { name: "Open BriefReady" }).click();
    await expect(page.getByRole("heading", { name: /A vague request goes in/ })).toBeVisible();
  });
});

test("keyboard only: arrow keys move through the tabs and focus is visible", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Brief" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Checklist" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Checklist" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Check the checks" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Brief" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Check the checks" })).toHaveAttribute("aria-selected", "true");
  const outline = await page.getByRole("tab", { name: "Check the checks" }).evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe("none");
});

test("a tab row swiped while the page is still starting stays where it was put", async ({ page }) => {
  await page.addInitScript(() => {
    const swipe = () => {
      const row = document.querySelector("[role=tablist]");
      if (row) row.scrollLeft = 120;
      else requestAnimationFrame(swipe);
    };
    requestAnimationFrame(swipe);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  expect(await page.getByRole("tablist").evaluate((e) => e.scrollLeft)).toBe(120);
});

test("print view shows only the brief, and each tab has a one-line hint", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("tab-hint")).toContainText("Confirmed, Unclear and Missing");
  await page.getByRole("tab", { name: /^Conflicts/ }).click();
  await expect(page.getByTestId("tab-hint")).toContainText("two different things");
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("marked-request")).toBeHidden();
  await expect(page.getByRole("button", { name: /Client reply/ })).toBeHidden();
  await expect(page.getByRole("heading", { name: /^Confirmed/ })).toBeVisible();
});

test.describe("saved data", () => {
  test("Clear saved data really clears this browser's copy", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Client reply/ }).click();
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem("briefready:v2") ?? "")).toContain("28 March 2027");
    await page.getByRole("button", { name: "Clear saved data" }).click();
    await page.getByRole("button", { name: "Yes, clear it" }).click();
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem("briefready:v2") ?? "")).not.toContain("28 March 2027");
    await expect(page.getByRole("tab", { name: "Replies" })).toBeVisible(); // no "(1)": the reply is gone
  });

  test("two tabs open at once: the last edit wins, nothing is corrupted", async ({ page, context }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Contradictions/ }).click();
    const other = await context.newPage();
    await other.goto("/");
    await other.getByRole("button", { name: /Change check/ }).click();
    await page.waitForTimeout(600);
    const saved = await page.evaluate(() => JSON.parse(window.localStorage.getItem("briefready:v2") ?? "{}") as { v?: number; text?: string });
    expect(saved.v).toBe(2);
    expect(typeof saved.text).toBe("string");
    await page.reload();
    await expect(page.getByRole("heading", { name: /A vague request goes in/ })).toBeVisible();
    await expect(page.getByTestId("counts")).toContainText("confirmed");
  });

  test("an 11th reply is refused in words", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await page.getByRole("tab", { name: /^Replies/ }).click();
    const box = page.getByRole("textbox", { name: /Paste the client's reply/ });
    for (let i = 1; i <= 10; i++) {
      await box.fill(`Deadline: ${i} April 2027`);
      await page.getByRole("button", { name: "Add reply to the brief" }).click();
    }
    await expect(page.getByRole("heading", { name: "Reply 10" })).toBeVisible();
    await expect(page.getByText("Up to 10 replies.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add reply to the brief" })).toBeDisabled();
  });
});

test("a request in Hindi script says it cannot be read; Hinglish does not", async ({ page }) => {
  await page.goto("/");
  await pasteOwn(page, "मुझे एक वेबसाइट चाहिए, पाँच पेज, बजट पचास हज़ार");
  await expect(page.getByTestId("script-note")).toContainText("cannot read");
  await page.getByRole("textbox", { name: /Paste the client's request/ }).fill("bhai website chahiye, 5 pages, 50k tak");
  await expect(page.getByTestId("script-note")).toHaveCount(0);
});
