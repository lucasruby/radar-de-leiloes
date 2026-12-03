import "dotenv/config";
import { db } from "./src/lib/db";

async function main() {
  const sources = ['superbid', 'caixa', 'vip_leiloes', 'sodre_santoro', 'freitas_leiloes', 'freitas', 'zuk', 'receita'];
  for (const source of sources) {
    const count = await db.lot.count({ where: { source } });
    const withImages = await db.lot.count({ where: { source, image_url: { not: null } } });
    console.log(`${source}: ${count} lots, ${withImages} with images`);
  }
  await db.$disconnect();
}

main().catch(console.error);
