import { test, expect } from "@playwright/test";

test("capture console errors and network", async ({ page }) => {
  const errors: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', error => {
    errors.push(error.message);
  });
  page.on('requestfailed', request => {
    failedRequests.push(`${request.method()} ${request.url()} - ${request.failure()?.errorText}`);
  });
  page.on('response', response => {
    if (response.status() === 404) {
      failedRequests.push(`404: ${response.url()}`);
    }
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(5000); // Wait for fetch to complete

  console.log("Console errors:", errors);
  console.log("Failed requests:", failedRequests);

  // Check what's rendered
  const content = await page.content();
  if (content.includes("Nenhum lote encontrado")) {
    console.log("Empty state shown");
  } else if (content.includes("animate-pulse")) {
    console.log("Skeleton loaders shown");
  } else if (content.includes('data-testid="lot-card"')) {
    console.log("Lot cards shown!");
  }

  // Check lots state
  const lotCards = await page.locator('[data-testid="lot-card"]').count();
  console.log("Lot cards count:", lotCards);
});