// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  const lots = await db.lot.findMany({ where: { source: 'vip_leiloes' }, take: 20 });
  console.log('VIP Leilões lots:', lots.length);
  lots.forEach(l => console.log('  -', l.lot_id, l.title.substring(0, 80), '|', l.asset_type, '|', l.state, '|', l.minimum_bid));
  await db.$disconnect();
}

main().catch(console.error);
