import "dotenv/config";

async function testOffersV2() {
  // O endpoint /offers/ existe! Vamos testar parâmetros válidos
  const baseUrl = 'https://offer-query.superbid.net/offers/';
  
  const tests = [
    // Parâmetros básicos
    `${baseUrl}?portalId=2&page=1&size=50`,
    `${baseUrl}?portalId=[2,15]&page=1&size=50&locale=pt_BR`,
    // Tentar auctionId
    `${baseUrl}?portalId=2&auctionId=782728&page=1&size=50`,
    `${baseUrl}?portalId=[2,15]&auctionId=782728&page=1&size=50&locale=pt_BR`,
    // Tentar auctionIds (array)
    `${baseUrl}?portalId=[2,15]&auctionIds=[782728]&page=1&size=50&locale=pt_BR`,
    // Tentar eventIds
    `${baseUrl}?portalId=[2,15]&eventIds=[782728]&page=1&size=50&locale=pt_BR`,
    // Tentar filter
    `${baseUrl}?portalId=[2,15]&filter=auctionId:782728&page=1&size=50&locale=pt_BR`,
    `${baseUrl}?portalId=[2,15]&filter=auctionId:[782728]&page=1&size=50&locale=pt_BR`,
    // Sem portalId
    `${baseUrl}?page=1&size=50`,
    `${baseUrl}?page=1&size=50&locale=pt_BR`,
    // Com productTypeId
    `${baseUrl}?portalId=[2,15]&filter=productTypeId:[13]&page=1&size=50&locale=pt_BR`,
    // Com categoryId
    `${baseUrl}?portalId=[2,15]&filter=categoryId:[11810]&page=1&size=50&locale=pt_BR`,
    // Tentar status
    `${baseUrl}?portalId=[2,15]&filter=statusId:[1]&page=1&size=50&locale=pt_BR`,
  ];

  for (const url of tests) {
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
        if (data.offers || data.data || data.items || data.results || data.lots || data.products || Array.isArray(data)) {
          const arr = data.offers || data.data || data.items || data.results || data.lots || data.products || data;
          console.log(`   ✅ ARRAY: ${arr.length} items`);
          if (arr.length > 0) {
            console.log(`   First:`, JSON.stringify(arr[0], null, 2).substring(0, 2000));
          }
        }
      } else {
        const text = await response.text();
        console.log(`   Error: ${text.substring(0, 300)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testOffersV2().catch(console.error);
