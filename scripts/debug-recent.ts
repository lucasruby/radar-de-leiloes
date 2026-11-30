// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Verificar os últimos lotes de electronics e furniture
  const lots = await db.$queryRaw`
    SELECT lot_id, asset_type, title, attributes->>'category' as category, 
           attributes->'productInfo'->'subCategory'->>'description' as subcategory,
           attributes->'productInfo'->'productType'->>'id' as product_type_id
    FROM "Lot" 
    WHERE source = 'superbid' 
    AND asset_type IN ('electronics', 'furniture', 'vehicle')
    ORDER BY created_at DESC
    LIMIT 20
  `;
  console.log('Lotes recentes (electronics, furniture, vehicle):');
  for (const lot of lots as any[]) {
    console.log(`${lot.lot_id} | ${lot.asset_type} | ${lot.title?.substring(0, 60)} | ptID: ${lot.product_type_id} | subcat: ${lot.subcategory}`);
  }
  await db.$disconnect();
}
main();

