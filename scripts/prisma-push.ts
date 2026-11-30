// @ts-nocheck
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { execSync } from "child_process";

try {
  execSync("npx prisma db push", { stdio: "inherit", cwd: "C:\\Users\\Lucas\\meu_projeto\\radar-de-leiloes" });
  console.log("✅ Schema pushed successfully");
} catch (e) {
  console.error("Error:", e);
}
