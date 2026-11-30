// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  const lots = await db.lot.findMany({ 
    where: { source: 'superbid' },
    select: { asset_type: true, title: true, attributes: true },
  });
  
  const typeCounts: Record<string, number> = {};
  for (const lot of lots) {
    const type = lot.asset_type || 'unknown';
    typeCounts[type] = (typeCounts[type] || 0) + 1;
  }
  
  console.log('Asset types:', typeCounts);
  
  // Show all non-property items
  const nonProperty = lots.filter(l => l.asset_type !== 'property');
  console.log(`\nAll non-property items (${nonProperty.length}):`);
  for (const lot of nonProperty) {
    const attrs = lot.attributes as Record<string, any> | null;
    const subcat = attrs?.subcategory || attrs?.subCategory?.description || '';
    console.log(`  ${lot.asset_type} [${subcat}]: ${lot.title}`);
  }
  
  await db.$disconnect();
}
main();

