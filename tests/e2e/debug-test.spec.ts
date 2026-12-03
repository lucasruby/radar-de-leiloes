import { test, expect } from "@playwright/test";
import fs from "fs";

test("debug event page", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", msg => {
    if (msg.type() === "error") {
      errors.push(msg.text());
    }
  });
  page.on("pageerror", error => {
    errors.push(error.message);
  });

  await page.goto("/eventos/test-event-id-e2e-tests");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(3000);

  // Check if the event-date element exists
  const eventDate = await page.locator('[data-testid="event-date"]').count();

  // Check if lot cards exist
  const lotCards = await page.locator('[data-testid="lot-card"]').count();

  // Check if event-badges exists
  const eventBadges = await page.locator('[data-testid="event-badges"]').count();

  // Get page content
  const content = await page.content();

  // Check for date text
  const hasDateText = content.includes('segunda-feira, 15 de dezembro de 2025');

  const result = {
    errors,
    eventDateCount: eventDate,
    lotCardCount: lotCards,
    eventBadgesCount: eventBadges,
    hasEventDate: content.includes('data-testid="event-date"'),
    hasLotCard: content.includes('data-testid="lot-card"'),
    hasEventBadges: content.includes('data-testid="event-badges"'),
    hasDateText,
    contentLength: content.length,
  };

  fs.writeFileSync("debug-result.json", JSON.stringify(result, null, 2));
  console.log("Debug result:", JSON.stringify(result, null, 2));
});