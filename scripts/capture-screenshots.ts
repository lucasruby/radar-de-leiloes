// @ts-nocheck
import { chromium } from "playwright";
import "dotenv/config";

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("📸 Capturando homepage...");
  await page.goto("http://localhost:3003", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "screenshots/homepage.png", fullPage: true });
  console.log("✅ Homepage salva");

  console.log("📸 Capturando página de lotes com score...");
  await page.goto("http://localhost:3003/lotes/cmwx5z0980000kwwckcvneijl", { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "screenshots/lot-detail.png", fullPage: true });
  console.log("✅ Lot detail salva");

  console.log("📸 Capturando API response...");
  const apiResponse = await page.goto("http://localhost:3003/api/lots?limit=3", { waitUntil: "networkidle" });
  const json = await apiResponse.json();
  console.log("📊 API Response:", JSON.stringify(json, null, 2).substring(0, 2000));

  await browser.close();
  console.log("🎉 Screenshots salvas em screenshots/");
}

main().catch(console.error);