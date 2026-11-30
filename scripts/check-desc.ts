// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  const lot = await db.lot.findFirst({ where: { source: 'superbid' }, select: { title: true, description: true, attributes: true } });
  console.log('TITLE:', lot?.title);
  console.log('DESCRIPTION (first 2000 chars):', lot?.description?.substring(0, 2000));
  console.log('---');
  console.log('ATTRIBUTES keys:', Object.keys(lot?.attributes || {}));
  await db.$disconnect();
}
main();

