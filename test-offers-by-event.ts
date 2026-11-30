import "dotenv/config";

async function testOffersByEvent() {
  // Tentar diferentes endpoints de ofertas baseados no eventId
  const eventId = 782728; // Feirão de Imóveis
  
  const urls = [
    // Tentar offer-query com diferentes paths
    `https://offer-query.superbid.net/offers/v2/?eventId=${eventId}&pageNumber=1&pageSize=50`,
    `https://offer-query.superbid.net/offers/v2/?auctionId=${eventId}&pageNumber=1&pageSize=50`,
    `https://offer-query.superbid.net/offers/v2/?eventId=${eventId}&portalId=[2,15]&pageNumber=1&pageSize=50&locale=pt_BR`,
    `https://offer-query.superbid.net/api/v2/offers?eventId=${eventId}&page=1&size=50`,
    `https://offer-query.superbid.net/v2/offers?eventId=${eventId}&page=1&size=50`,
    // Tentar search
    `https://offer-query.superbid.net/search/v2/?eventId=${eventId}&pageNumber=1&pageSize=50&locale=pt_BR`,
    `https://offer-query.superbid.net/search/v2/?auctionId=${eventId}&pageNumber=1&pageSize=50&locale=pt_BR`,
    // Tentar products
    `https://offer-query.superbid.net/products/v2/?eventId=${eventId}&pageNumber=1&pageSize=50&locale=pt_BR`,
    `https://offer-query.superbid.net/products/v2/?auctionId=${eventId}&pageNumber=1&pageSize=50&locale=pt_BR`,
    // Tentar lot
    `https://offer-query.superbid.net/lots/v2/?eventId=${eventId}&pageNumber=1&pageSize=50&locale=pt_BR`,
    // Tentar com portalId
    `https://offer-query.superbid.net/offers/?portalId=2&eventId=${eventId}&page=1&size=50`,
    `https://offer-query.superbid.net/v1/offers?eventId=${eventId}&page=1&size=50`,
    // Tentar marketplace
    `https://offer-query.superbid.net/marketplace/offers?eventId=${eventId}&page=1&size=50`,
  ];

  for (const url of urls) {
    console.log(`\n🔍 ${url}`);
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
        console.log(`   Keys: ${Object.keys(data).join(', ')}`);
        if (data.offers || data.data || data.items || data.results || data.lots || data.products) {
          const arr = data.offers || data.data || data.items || data.results || data.lots || data.products;
          console.log(`   ✅ ARRAY: ${arr.length} items`);
          if (arr.length > 0) {
            console.log(`   First:`, JSON.stringify(arr[0], null, 2).substring(0, 2000));
          }
        }
      } else {
        const text = await response.text();
        console.log(`   Error: ${text.substring(0, 200)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testOffersByEvent().catch(console.error);
