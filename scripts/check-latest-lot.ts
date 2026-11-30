import { db } from "@/lib/db";

async function check() {
  const lot = await db.lot.findFirst({
    where: { source: "caixa" },
    orderBy: { created_at: "desc" },
    select: { lot_id: true, source_lot_ref: true, title: true, description: true, edital_url: true, image_url: true, attributes: true, opportunity_score: true }
  });

  console.log("title:", lot?.title);
  console.log("description:", lot?.description);
  console.log("edital_url:", lot?.edital_url);
  console.log("image_url:", lot?.image_url);
  console.log("attributes.sourceUrl:", (lot?.attributes as any)?.sourceUrl);
  console.log("attributes.link_detalhe:", (lot?.attributes as any)?.link_detalhe);
  console.log("attributes.tipo_imovel:", (lot?.attributes as any)?.tipo_imovel);
  console.log("attributes.property_type:", (lot?.attributes as any)?.property_type);
  console.log("attributes:", JSON.stringify(lot?.attributes, null, 2));
  console.log("opportunity_score:", lot?.opportunity_score);
}

check().finally(() => db.$disconnect());