// @ts-nocheck
import { execSync } from "child_process";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env" });

// Set env vars for the child process
process.env.DATABASE_URL = process.env.DATABASE_URL || "";
process.env.DIRECT_URL = process.env.DIRECT_URL || "";

console.log("DATABASE_URL:", process.env.DATABASE_URL ? "SET" : "UNDEFINED");
console.log("DIRECT_URL:", process.env.DIRECT_URL ? "SET" : "UNDEFINED");

execSync("npx prisma migrate dev --name init", {
  stdio: "inherit",
  env: process.env
});
