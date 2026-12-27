import { expect, type Page } from "@playwright/test";

export async function signIn(page: Page, email: string, next?: string) {
  if (next) await page.goto(next);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  const code = (await page.getByTestId("demo-code").locator("strong").textContent())!;
  await page.getByLabel("Code").fill(code);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByLabel("Code")).toHaveCount(0); await page.waitForURL((u) => u.pathname !== "/sign-in"); // the next page has its own checkbox
}
export async function sampleToPreliminary(page: Page, name = "Zervanya Skyline, Noida", started = false) {
  if (!started) { await page.goto("/analyse?new=1"); await page.getByRole("button", { name: name.split(",")[0] }).click(); }
  await page.getByRole("button", { name: "Fill in the sample answers" }).click();
  await page.getByRole("checkbox", { name: /exact project/ }).check();
  await page.getByRole("button", { name: "Get report" }).click();
  // Choosing the report leads to the payment page. The free assessment is still there to read.
  await page.waitForURL(/\/checkout\//, { timeout: 25_000 }); await expect(page.getByTestId("pay-card")).toContainText("₹999");
  await page.getByRole("link", { name: "See your free assessment" }).click();
  await expect(page.getByText("Your preliminary property assessment is ready.")).toBeVisible({ timeout: 20_000 });
  return page.url().split("/").pop()!;
}
