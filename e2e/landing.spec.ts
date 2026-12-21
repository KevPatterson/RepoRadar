import { expect, test } from "@playwright/test";

test("landing page clearly identifies its disconnected preview", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Observe what changes." }),
  ).toBeVisible();
  await expect(page.getByText("NO LIVE DATA", { exact: false })).toBeVisible();
  await expect(page.getByText("PREVIEW · NOT CONNECTED TO GITHUB")).toBeVisible();
});
