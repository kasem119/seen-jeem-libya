import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("RTL hello page loads with working Cloudflare bindings and no serious a11y issues", async ({
  page,
}) => {
  await page.goto("/");

  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", "ar");
  await expect(html).toHaveAttribute("dir", "rtl");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "سين جيم ليبيا",
  );

  await expect(page.getByTestId("d1-status")).toHaveAttribute(
    "data-status",
    "ok",
  );
  await expect(page.getByTestId("r2-status")).toHaveAttribute(
    "data-status",
    "ok",
  );

  const axeResults = await new AxeBuilder({ page }).analyze();
  const severeViolations = axeResults.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  expect(severeViolations).toEqual([]);
});
