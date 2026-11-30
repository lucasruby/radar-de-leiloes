// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Buscar subcategorias para productType 16 e 17
  const lots = await db.$queryRaw`
    SELECT DISTINCT 
      attributes->'productInfo'->'subCategory'->>'description' as subcategory,
      attributes->>'category' as category,
      attributes->'productInfo'->'productType'->>'description' as product_type
    FROM "Lot" 
    WHERE source = 'superbid' 
    AND (attributes->'productInfo'->'productType'->>'description' ILIKE '%movimentação%' 
         OR attributes->'productInfo'->'productType'->>'description' ILIKE '%sucata%')
    ORDER BY product_type, subcategory
  `;
  console.log('Subcategorias para Movimentação & Transporte e Sucatas:');
  for (const lot of lots as any[]) {
    console.log(`  subcat: ${lot.subcategory} | cat: ${lot.category} | ptype: ${lot.product_type}`);
  }
  await db.$disconnect();
}
main();

