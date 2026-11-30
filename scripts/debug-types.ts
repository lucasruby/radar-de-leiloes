// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Verificar os últimos lotes salvos do Superbid para ver categoria/subcategoria
  const lots = await db.$queryRaw`
    SELECT lot_id, asset_type, title, attributes->>'category' as category, 
           attributes->'productInfo'->'subCategory'->>'description' as subcategory,
           attributes->'productInfo'->'productType'->>'description' as product_type
    FROM "Lot" 
    WHERE source = 'superbid' 
    ORDER BY created_at DESC
    LIMIT 20
  `;
  console.log('Últimos 20 lotes:');
  for (const lot of lots as any[]) {
    console.log(`${lot.lot_id} | ${lot.asset_type} | ${lot.title?.substring(0, 50)} | cat: ${lot.category} | subcat: ${lot.subcategory} | ptype: ${lot.product_type}`);
  }
  await db.$disconnect();
}
main();

