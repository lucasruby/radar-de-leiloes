// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";

async function main() {
  // Buscar todos os lotes e verificar judicial
  const lots = await db.lot.findMany({ 
    where: { source: 'superbid' },
    select: { title: true, description: true, attributes: true },
    take: 10
  });
  
  for (const lot of lots) {
    const hasJudicial = lot.attributes?.judicial && Object.keys(lot.attributes.judicial).length > 0;
    console.log(`\n--- ${lot.title} ---`);
    console.log(`Has judicial: ${hasJudicial}`);
    if (hasJudicial) {
      console.log('JUDICIAL:', JSON.stringify(lot.attributes.judicial, null, 2));
    }
    // Verificar se a descrição rica está lá
    const desc = lot.description || '';
    const hasRichDesc = desc.includes('INFORMAÇÕES JUDICIAIS') || desc.includes('ETAPAS DO LEILÃO') || desc.includes('DADOS DO LEILÃO') || desc.includes('VALORES');
    console.log(`Has rich desc sections: ${hasRichDesc}`);
  }
  await db.$disconnect();
}
main();

