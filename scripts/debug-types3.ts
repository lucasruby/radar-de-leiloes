// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Buscar todos os valores únicos de productType description
  const lots = await db.$queryRaw`
    SELECT DISTINCT 
      attributes->'productInfo'->'productType'->>'description' as product_type,
      attributes->'productInfo'->'productType'->>'id' as product_type_id
    FROM "Lot" 
    WHERE source = 'superbid' 
    ORDER BY product_type
  `;
  console.log('Product Types únicos:');
  for (const lot of lots as any[]) {
    console.log(`  id: ${lot.product_type_id} | ${lot.product_type}`);
  }
  await db.$disconnect();
}
main();

