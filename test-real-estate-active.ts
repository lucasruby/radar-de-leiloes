import "dotenv/config";

async function testRealEstateActive() {
  // Buscar imóveis e filtrar ativos no código
  const baseUrl = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&pageNumber=1&pageSize=100&locale=pt_BR&orderBy=lotNumber:asc;subLotNumber:asc';
  
  // Testar só imóveis
  const url = `${baseUrl}&filter=product.productType.id:[13]`;
  console.log(`🔍 Buscando imóveis (pageSize=100)...`);
  
  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://www.superbid.net/',
        'Origin': 'https://www.superbid.net',
      },
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log(`Total imóveis: ${data.total}`);
      console.log(`Retornados: ${data.offers?.length || 0}`);
      
      // Filtrar ativos (statusId=1)
      const active = data.offers?.filter((o: any) => o.statusId === 1) || [];
      console.log(`Ativos (statusId=1): ${active.length}`);
      
      if (active.length > 0) {
        console.log('\n=== PRIMEIROS 10 IMÓVEIS ATIVOS ===');
        active.slice(0, 10).forEach((offer: any, i: number) => {
          console.log(`${i+1}. ${offer.product?.shortDesc?.substring(0, 80)}`);
          console.log(`   Estado: ${offer.product?.location?.state} | Cidade: ${offer.product?.location?.city}`);
          console.log(`   Preço: ${offer.priceFormatted} | Lance inicial: ${offer.offerDetail?.initialBidValueFormatted}`);
          console.log(`   Imagens: ${offer.product?.galleryJson?.length || 0}`);
          console.log(`   Leilão: ${offer.auction?.desc?.substring(0, 60)}`);
          console.log(`   Data fim: ${offer.endDate}`);
          console.log(`   Status: ${offer.offerStatus?.statusCode} (${offer.offerStatus?.giveYourBid ? 'Pode dar lance' : 'Fechado'})`);
          console.log('');
        });
      }
      
      // Verificar distribuição de status
      const statusCount: Record<number, number> = {};
      data.offers?.forEach((o: any) => {
        statusCount[o.statusId] = (statusCount[o.statusId] || 0) + 1;
      });
      console.log('Distribuição de status:', statusCount);
      
      // Verificar estados
      const stateCount: Record<string, number> = {};
      data.offers?.forEach((o: any) => {
        const state = o.product?.location?.state || 'N/A';
        stateCount[state] = (stateCount[state] || 0) + 1;
      });
      console.log('Top 10 estados:', Object.entries(stateCount).sort((a,b) => b[1]-a[1]).slice(0,10));
      
    } else {
      const text = await response.text();
      console.log(`Error: ${text.substring(0, 200)}`);
    }
  } catch (error) {
    console.error(error);
  }
}

testRealEstateActive().catch(console.error);
