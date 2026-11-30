import "dotenv/config";

async function testCombinedFilters() {
  const baseUrl = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&pageNumber=1&pageSize=20&locale=pt_BR&orderBy=lotNumber:asc;subLotNumber:asc';
  
  const filters = [
    // Imóveis ativos
    'filter=product.productType.id:[13],statusId:[1]',
    // Imóveis (todos status)
    'filter=product.productType.id:[13]',
    // Imóveis comerciais ativos
    'filter=product.subCategory.id:[10119],statusId:[1]', // Imóveis Comerciais
    'filter=product.subCategory.id:[10120],statusId:[1]', // Salas
    // Leilão (modalityId 4) ativos
    'filter=auction.modalityId:[4],statusId:[1]',
    // Leilão + Imóveis
    'filter=auction.modalityId:[4],product.productType.id:[13],statusId:[1]',
    // Testar category (pode ser product.category.id)
    'filter=product.category.id:[10119],statusId:[1]',
  ];

  for (const filter of filters) {
    const url = `${baseUrl}&${filter}`;
    console.log(`\n🔍 ${filter}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.superbid.net/',
          'Origin': 'https://www.superbid.net',
        },
      });
      console.log(`   Status: ${response.status}`);
      if (response.ok) {
        const data = await response.json();
        console.log(`   Total: ${data.total}`);
        console.log(`   Offers: ${data.offers?.length || 0}`);
        if (data.offers && data.offers.length > 0) {
          console.log(`   Sample: ${data.offers[0].product?.shortDesc?.substring(0, 60)}...`);
          console.log(`   State: ${data.offers[0].product?.location?.state}`);
          console.log(`   City: ${data.offers[0].product?.location?.city}`);
          console.log(`   Price: ${data.offers[0].priceFormatted}`);
          console.log(`   Images: ${data.offers[0].product?.galleryJson?.length || 0}`);
          console.log(`   Status: ${data.offers[0].statusId}`);
        }
      } else {
        const text = await response.text();
        console.log(`   Error: ${text.substring(0, 100)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testCombinedFilters().catch(console.error);
