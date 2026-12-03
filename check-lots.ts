import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter });

async function main() {
  const lots = await db.lot.findMany({ take: 10 });
  console.log('Lots:', JSON.stringify(lots.map(l => ({ lot_id: l.lot_id, event_id: l.event_id })), null, 2));
}

main().catch(console.error).finally(() => db.$disconnect());