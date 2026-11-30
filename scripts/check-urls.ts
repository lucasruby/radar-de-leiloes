import { db } from "@/lib/db";

async function check() {
  const lot = await db.lot.findFirst({
    where: { source: "caixa" },
    select: { lot_id: true, source_lot_ref: true, edital_url: true, image_url: true, attributes: true }
  });

  console.log("edital_url:", lot?.edital_url);
  console.log("image_url:", lot?.image_url);
  console.log("attributes.sourceUrl:", (lot?.attributes as any)?.sourceUrl);
  console.log("attributes.editalUrl:", (lot?.attributes as any)?.editalUrl);
  console.log("attributes.imageUrl:", (lot?.attributes as any)?.imageUrl);
}

check().finally(() => db.$disconnect());