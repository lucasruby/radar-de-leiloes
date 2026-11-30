// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Buscar um lote que tenha judicial info
  const lot = await db.lot.findFirst({ 
    where: { 
      source: 'superbid',
      attributes: {
        path: ['judicial'],
        not: null
      }
    }, 
    select: { title: true, description: true, attributes: true } 
  });
  console.log('TITLE:', lot?.title);
  console.log('DESCRIPTION (first 3000 chars):', lot?.description?.substring(0, 3000));
  console.log('---');
  console.log('JUDICIAL:', JSON.stringify(lot?.attributes?.judicial, null, 2));
  await db.$disconnect();
}
main();
