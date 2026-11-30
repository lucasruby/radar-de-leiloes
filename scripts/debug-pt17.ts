// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Verificar subcategorias do productType 17 (Sucatas) nos lotes recentes
  const lots = await db.$queryRaw`
    SELECT DISTINCT 
      attributes->'productInfo'->'subCategory'->>'description' as subcategory,
      attributes->'productInfo'->'productType'->>'id' as product_type_id
    FROM "Lot" 
    WHERE source = 'superbid' 
    AND attributes->'productInfo'->'productType'->>'id' = '17'
    ORDER BY subcategory
  `;
  console.log('Subcategorias productType 17 (Sucatas):');
  for (const lot of lots as any[]) {
    console.log(`  ${lot.subcategory} | ptID: ${lot.product_type_id}`);
  }
  await db.$disconnect();
}
main();

