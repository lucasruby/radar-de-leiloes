// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  const lot = await db.lot.findFirst({ 
    where: { 
      source: 'superbid',
      title: { contains: 'Casa em alvenaria' }
    }, 
    select: { title: true, description: true } 
  });
  console.log('TITLE:', lot?.title);
  console.log('FULL DESCRIPTION:');
  console.log(lot?.description);
  await db.$disconnect();
}
main();

