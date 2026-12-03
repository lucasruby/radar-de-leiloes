import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter });

async function main() {
  const lots = await db.lot.findMany({
    where: { event_id: "test-event-id-e2e-tests" },
    select: { lot_id: true, asset_type: true, title: true }
  });
  console.log('Event lots:', JSON.stringify(lots, null, 2));

  const allLots = await db.lot.findMany({
    select: { asset_type: true }
  });
  const counts = allLots.reduce((acc, l) => {
    acc[l.asset_type] = (acc[l.asset_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  console.log('All asset types:', counts);
}

main().catch(console.error).finally(() => db.$disconnect());