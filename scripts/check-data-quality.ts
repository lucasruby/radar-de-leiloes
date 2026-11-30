// @ts-nocheck
// Script para verificar qualidade dos dados no banco
// Uso: npx tsx scripts/check-data-quality.ts [source]

import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  const args = process.argv.slice(2);
  const source = args[0] || "all";

  console.log("📊 Verificação de Qualidade dos Dados");
  console.log("=".repeat(60));

  const sources = source === "all"
    ? ["superbid", "caixa", "detran", "receita", "tribunal", "vip_leiloes", "sodre_santoro", "freitas_leiloes", "zuk"]
    : [source];

  for (const src of sources) {
    await checkSourceQuality(src);
  }

  await db.$disconnect();
}

async function checkSourceQuality(source: string) {
  console.log(`\n🔍 Fonte: ${source.toUpperCase()}`);
  console.log("-".repeat(40));

  const total = await db.lot.count({ where: { source } });
  if (total === 0) {
    console.log("  Nenhum lote encontrado");
    return;
  }

  const withImages = await db.lot.count({
    where: { source, image_url: { not: null } }
  });

  const withDescription = await db.lot.count({
    where: { source, description: { not: null } }
  });

  const withBidResult = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) as count FROM "Lot" WHERE source = ${source} AND minimum_bid IS NOT NULL
  `;
  const withBid = Number(withBidResult[0]?.count || 0);

  const withAppraisalResult = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) as count FROM "Lot" WHERE source = ${source} AND appraisal_value IS NOT NULL
  `;
  const withAppraisal = Number(withAppraisalResult[0]?.count || 0);

  const withDiscountResult = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*) as count FROM "Lot" WHERE source = ${source} AND discount_pct IS NOT NULL
  `;
  const withDiscount = Number(withDiscountResult[0]?.count || 0);

  const byState = await db.lot.groupBy({
    by: ["state"],
    where: { source },
    _count: true,
    _avg: { minimum_bid: true },
    _min: { minimum_bid: true },
    _max: { minimum_bid: true },
    orderBy: { _count: { state: "desc" } }
  });

  const byCity = await db.lot.groupBy({
    by: ["city"],
    where: { source },
    _count: true,
    orderBy: { _count: { city: "desc" } },
    take: 10
  });

  const recent24h = await db.lot.count({
    where: { source, created_at: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }
  });
  const recent7d = await db.lot.count({
    where: { source, created_at: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }
  });
  const recent30d = await db.lot.count({
    where: { source, created_at: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }
  });

  const futureAuctions = await db.lot.count({
    where: { source, auction_date: { gte: new Date() } }
  });
  const pastAuctions = await db.lot.count({
    where: { source, auction_date: { lt: new Date() } }
  });

  const priceStatsResult = await db.$queryRaw<{ min: number, max: number, avg: number }[]>`
    SELECT
      MIN(minimum_bid)::numeric as min,
      MAX(minimum_bid)::numeric as max,
      AVG(minimum_bid)::numeric as avg
    FROM "Lot" WHERE source = ${source} AND minimum_bid IS NOT NULL
  `;
  const priceStats = priceStatsResult[0] || { min: 0, max: 0, avg: 0 };

  console.log(`  Total: ${total}`);
  console.log(`  Com imagem: ${withImages} (${((withImages / total) * 100).toFixed(1)}%)`);
  console.log(`  Com descrição: ${withDescription} (${((withDescription / total) * 100).toFixed(1)}%)`);
  console.log(`  Com lance mínimo: ${withBid} (${((withBid / total) * 100).toFixed(1)}%)`);
  console.log(`  Com avaliação: ${withAppraisal} (${((withAppraisal / total) * 100).toFixed(1)}%)`);
  console.log(`  Com desconto: ${withDiscount} (${((withDiscount / total) * 100).toFixed(1)}%)`);
  console.log(`  Leilões futuros: ${futureAuctions}`);
  console.log(`  Leilões passados: ${pastAuctions}`);
  console.log(`  Adicionados 24h: ${recent24h} | 7d: ${recent7d} | 30d: ${recent30d}`);

  if (priceStats.min) {
    console.log(`  Preços: Mín R$ ${Number(priceStats.min).toLocaleString("pt-BR")} | Máx R$ ${Number(priceStats.max).toLocaleString("pt-BR")} | Média R$ ${Number(priceStats.avg || 0).toLocaleString("pt-BR")}`);
  }

  console.log(`  Top 10 Estados:`);
  byState.slice(0, 10).forEach(s => {
    console.log(`    ${s.state}: ${s._count} (Média: R$ ${s._avg.minimum_bid ? Number(s._avg.minimum_bid).toLocaleString("pt-BR") : "N/A"})`);
  });

  console.log(`  Top 10 Cidades:`);
  byCity.forEach(c => {
    console.log(`    ${c.city}: ${c._count}`);
  });

  const duplicates = await db.$queryRaw<{ source_lot_ref: string, count: bigint }[]>`
    SELECT source_lot_ref, COUNT(*) as count
    FROM "Lot"
    WHERE source = ${source}
    GROUP BY source_lot_ref
    HAVING COUNT(*) > 1
  `;

  if (duplicates.length > 0) {
    console.log(`  ⚠️  Duplicatas encontradas: ${duplicates.length}`);
  }

  const incompleteResult = await db.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM "Lot"
      WHERE source = ${source}
      AND (
        title = '' OR
        state = '' OR
        city = '' OR
        minimum_bid IS NULL OR
        auction_date IS NULL
      )
    `;
    const incomplete = Number(incompleteResult[0]?.count || 0);

  if (incomplete > 0) {
    console.log(`  ⚠️  Lotes incompletos: ${incomplete}`);
  }
}

main().catch(async (error) => {
  console.error("💥 Erro:", error);
  await db.$disconnect();
  process.exit(1);
});
