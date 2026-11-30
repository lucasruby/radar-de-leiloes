// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Verificar os últimos lotes salvos do Superbid para ver categoria/subcategoria
  const lots = await db.$queryRaw`
    SELECT lot_id, asset_type, title, attributes->>'category' as category, 
           attributes->'productInfo'->'subCategory'->>'description' as subcategory,
           attributes->'productInfo'->'productType'->>'description' as product_type,
           attributes->'productInfo'->'productType'->>'id' as product_type_id
    FROM "Lot" 
    WHERE source = 'superbid' 
    AND created_at > NOW() - INTERVAL '1 hour'
    ORDER BY created_at DESC
    LIMIT 30
  `;
  console.log('Lotes recentes (última hora):');
  for (const lot of lots as any[]) {
    console.log(`${lot.lot_id} | ${lot.asset_type} | ${lot.title?.substring(0, 50)} | ptID: ${lot.product_type_id} | ptype: ${lot.product_type} | subcat: ${lot.subcategory}`);
  }
  await db.$disconnect();
}
main();

