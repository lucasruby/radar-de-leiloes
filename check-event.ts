import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter });

async function main() {
  const event = await db.event.findUnique({
    where: { event_id: 'test-event-id-e2e-tests' },
    include: { lots: true }
  });
  console.log('Event:', JSON.stringify(event, null, 2));
}

main().catch(console.error).finally(() => db.$disconnect());