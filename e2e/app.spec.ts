import { allowClipboard, expect, readClipboard, test } from "./helpers";

test.describe("judge path: no sign-in, no walkthrough", () => {
  test("opens with a sample already analysed", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /A vague request goes in/ })).toBeVisible();
    await expect(page.getByTestId("counts")).toContainText("confirmed");
    await expect(page.getByTestId("counts")).toContainText("missing");
    await expect(page.getByTestId("marked-request").locator("mark").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Confirmed/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Unclear/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Missing/ })).toBeVisible();
  });

  test("hovering a brief line highlights the client's words", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("list").filter({ hasText: "What is being built" }).locator("li").first().hover();
    await expect(page.getByTestId("marked-request").locator("mark.m-on").first()).toBeVisible();
  });

  test("edit a line, see the tag, reset it, and copy the brief", async ({ page, context }) => {
    await allowClipboard(context);
    await page.goto("/");
    const box = page.getByRole("textbox", { name: /^Features, editable/ }).first();
    await box.fill("“Customers can order cakes and pay by UPI” (client confirmed on call)");
    await expect(page.getByText("Edited by you").first()).toBeVisible();
    await page.getByRole("button", { name: "Copy brief" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Copied the brief" })).toBeVisible();
    const clip = await readClipboard(page);
    expect(clip).toContain("# Draft brief");
    expect(clip).toContain("client confirmed on call");
    expect(clip).toContain("(edited by you)");
    expect(clip).toContain("## Original request");
    expect(clip).toContain("Hi, we run a small bakery in Pune");
    await page.getByRole("button", { name: "Reset" }).first().click();
    await expect(page.getByText("Edited by you")).toHaveCount(0);
  });

  test("add a line to the brief", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "+ Add a line" }).first().click();
    await expect(page.getByText("Added by you")).toBeVisible();
    await page.getByRole("textbox", { name: /Your note, editable/ }).fill("Client wants a gift-box option");
    await page.getByRole("button", { name: "Copy brief" }).click();
  });

  test("paste your own request and the brief updates as you type, in the browser", async ({ page }) => {
    const calls: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/analyze")) calls.push(r.url());
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Paste your own" }).click();
    await page.getByRole("textbox", { name: /Paste the client's request/ }).fill("I need a website with 4 pages. Deadline is 12 February 2027. Budget is ₹80,000. Priya approves the final design.");
    await expect(page.getByTestId("counts")).toContainText("5 confirmed");
    await page.getByRole("button", { name: "Show highlights" }).click();
    await expect(page.getByTestId("marked-request").locator("mark").first()).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  test("checklist can be ticked and the client message copied", async ({ page, context }) => {
    await allowClipboard(context);
    await page.goto("/");
    await page.getByRole("tab", { name: "Checklist" }).click();
    await page.getByRole("checkbox").first().check();
    await page.getByRole("tab", { name: "Questions" }).click();
    await page.getByRole("button", { name: "Copy as a message to the client" }).click();
    const clip = await readClipboard(page);
    expect(clip).toContain("1. ");
    expect(clip).toContain("You wrote");
  });

  test("make the model lie: every invented claim is stopped", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Check the checks" }).click();
    await page.getByRole("button", { name: "Make the model lie" }).click();
    await expect(page.getByTestId("break-summary")).toContainText(/(\d+) of \1 invented claims stopped/);
    await expect(page.getByTestId("break-summary")).toContainText("identical");
  });

  test("assurance page computes live and shows zero unsupported lines", async ({ page }) => {
    await page.goto("/assurance");
    await expect(page.getByTestId("ran-at")).toContainText("Ran just now");
    const honest = page.getByTestId("honest");
    await expect(honest.locator("tr").nth(1).locator("td").nth(1)).toHaveText("0");
    await expect(page.getByTestId("accuracy")).toContainText("Held-out");
    await expect(page.getByTestId("ablation")).toContainText("Without G1");
  });

  test("no horizontal scroll on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(1);
  });
});

test.describe("Smart mode (model mocked at the network edge)", () => {
  test("model output goes through the same checks; invented claims are dropped", async ({ page }) => {
    await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, app: "briefready", llm: { configured: true, model: "mock" } } }));
    await page.route("**/api/analyze", (r) =>
      r.fulfill({
        json: {
          mode: "smart",
          proposals: [
            { decision: "deadline", value: "1 March 2027", quote: "ship by 1 March 2027", source: "llm" },
            { decision: "approver", value: "Rahul", quote: "Rahul will approve", source: "llm" },
            { decision: "pages", value: "5", quote: "Maybe 5 pages", source: "llm" },
          ],
          meta: { ms: 800, skipped: 0, model: "mock", masked: 0 },
        },
      }),
    );
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Smart" })).toBeEnabled();
    await page.getByRole("button", { name: "Analyse with AI and rules" }).click();
    await expect(page.getByText(/mock proposed 3 lines. 1 passed the checks, 2 were dropped/)).toBeVisible();
    await expect(page.getByText("Rahul")).toHaveCount(0);
    await expect(page.getByText("1 March 2027")).toHaveCount(0);
  });

  test("falls back to rules-only, visibly, when the model fails", async ({ page }) => {
    await page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, llm: { configured: true, model: "mock" } } }));
    await page.route("**/api/analyze", (r) => r.fulfill({ json: { mode: "rules", reason: "llm-failed", proposals: [] } }));
    await page.goto("/");
    await page.getByRole("button", { name: "Analyse with AI and rules" }).click();
    await expect(page.getByText(/did not answer. Showing the rules-only result instead/)).toBeVisible();
    await expect(page.getByTestId("counts")).toContainText("confirmed");
  });

  test("with no key set, the screen does not offer or mention Smart mode", async ({ page }) => {
    const health = page.waitForResponse("**/api/health");
    await page.goto("/");
    await health;
    await expect(page.getByTestId("counts")).toContainText("confirmed");
    await expect(page.getByRole("group", { name: "Analysis mode" })).toHaveCount(0);
    await expect(page.getByText(/smart mode|AI model/i)).toHaveCount(0);
  });
});
