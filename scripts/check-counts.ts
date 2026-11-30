import { db } from "@/lib/db";

async function check() {
  const count = await db.lot.count({ where: { source: "caixa" } });
  const withScore = await db.lot.count({ where: { source: "caixa", opportunity_score: { not: null } } });
  const withViability = await db.lotViability.count({ where: { lot: { source: "caixa" } } });
  console.log("Total Caixa lots:", count);
  console.log("With opportunity score:", withScore);
  console.log("With viability:", withViability);
}

check().finally(() => db.$disconnect());