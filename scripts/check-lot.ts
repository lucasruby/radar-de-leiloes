import { db } from "@/lib/db";

async function check() {
  const lot = await db.lot.findUnique({ where: { lot_id: 'cmwwv0w9v000hp0wcnsnov0ep' }, include: { viability: true } });
  console.log(JSON.stringify(lot, null, 2));
}

check().finally(() => db.$disconnect());