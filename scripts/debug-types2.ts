// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Buscar todos os valores únicos de subcategory e category para productType 14
  const lots = await db.$queryRaw`
    SELECT DISTINCT 
      attributes->'productInfo'->'subCategory'->>'description' as subcategory,
      attributes->>'category' as category,
      attributes->'productInfo'->'productType'->>'description' as product_type
    FROM "Lot" 
    WHERE source = 'superbid' 
    AND attributes->'productInfo'->'productType'->>'description' ILIKE '%industrial%'
    ORDER BY subcategory
  `;
  console.log('Subcategorias únicas para Industrial:');
  for (const lot of lots as any[]) {
    console.log(`  subcat: ${lot.subcategory} | cat: ${lot.category} | ptype: ${lot.product_type}`);
  }
  await db.$disconnect();
}
main();

