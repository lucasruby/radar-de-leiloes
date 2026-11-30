// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  const lot = await db.lot.findFirst({ where: { source: 'superbid' }, select: { attributes: true } });
  console.log(JSON.stringify(lot?.attributes, null, 2));
  await db.$disconnect();
}
main();
