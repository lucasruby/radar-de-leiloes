import { db } from "@/lib/db";

async function check() {
  // Get a recently created lot from the SP scrape
  const lot = await db.lot.findFirst({
    where: {
      source: "caixa",
      source_lot_ref: { startsWith: "CAIXA-1795926" }  // timestamp from today's scrape
    },
    select: { lot_id: true, source_lot_ref: true, edital_url: true, image_url: true, attributes: true }
  });

  if (!lot) {
    console.log("No new lot found");
    return;
  }

  console.log("lot_id:", lot.lot_id);
  console.log("source_lot_ref:", lot.source_lot_ref);
  console.log("edital_url:", lot.edital_url);
  console.log("image_url:", lot.image_url);
  console.log("attributes.sourceUrl:", (lot.attributes as any)?.sourceUrl);
  console.log("attributes.editalUrl:", (lot.attributes as any)?.editalUrl);
  console.log("attributes.imageUrl:", (lot.attributes as any)?.imageUrl);
  console.log("attributes.numero_imovel:", (lot.attributes as any)?.numero_imovel);
}

check().finally(() => db.$disconnect());