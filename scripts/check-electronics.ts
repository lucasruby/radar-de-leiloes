// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Buscar itens que podem ser eletrônicos mas estão como machinery
  const lots = await db.lot.findMany({ 
    where: { 
      source: 'superbid',
      asset_type: 'machinery'
    },
    select: { title: true, asset_type: true, attributes: true },
  });
  
  for (const lot of lots) {
    const ptId = lot.attributes?.productTypeId;
    const ptDesc = lot.attributes?.productType;
    const cat = lot.attributes?.category;
    const subcat = lot.attributes?.subcategory;
    console.log(`${lot.asset_type} | typeId: ${ptId} | type: ${ptDesc} | cat: ${cat} | subcat: ${subcat} | ${lot.title}`);
  }
  
  await db.$disconnect();
}
main();

