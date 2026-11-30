import "dotenv/config";

async function testOffersV3() {
  // O endpoint /offers/ existe! Vamos testar com pageSize/pageNumber como no events API
  const baseUrl = 'https://offer-query.superbid.net/offers/';
  
  const tests = [
    // Parâmetros no estilo events API
    `${baseUrl}?portalId=[2,15]&pageNumber=1&pageSize=50&locale=pt_BR`,
    `${baseUrl}?portalId=2&pageNumber=1&pageSize=50&locale=pt_BR`,
    // Com filter
    `${baseUrl}?portalId=[2,15]&filter=productTypeId:[13]&pageNumber=1&pageSize=50&locale=pt_BR`,
    `${baseUrl}?portalId=[2,15]&filter=categoryId:[11810]&pageNumber=1&pageSize=50&locale=pt_BR`,
    `${baseUrl}?portalId=[2,15]&filter=statusId:[1]&pageNumber=1&pageSize=50&locale=pt_BR`,
    // Com auctionId no filter
    `${baseUrl}?portalId=[2,15]&filter=auctionId:[782728]&pageNumber=1&pageSize=50&locale=pt_BR`,
    // Tentar orderBy
    `${baseUrl}?portalId=[2,15]&pageNumber=1&pageSize=50&locale=pt_BR&orderBy=initialBidValue:asc`,
    `${baseUrl}?portalId=[2,15]&pageNumber=1&pageSize=50&locale=pt_BR&orderBy=lotNumber:asc;subLotNumber:asc`,
    // Tentar sem filter mas com portalId
    `${baseUrl}?portalId=[2,15]&pageNumber=1&pageSize=100&locale=pt_BR`,
    // Tentar requestOrigin
    `${baseUrl}?portalId=[2,15]&pageNumber=1&pageSize=50&locale=pt_BR&requestOrigin=marketplace`,
    // Tentar timeZoneId
    `${baseUrl}?portalId=[2,15]&pageNumber=1&pageSize=50&locale=pt_BR&timeZoneId=America/Sao_Paulo`,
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

testOffersV3().catch(console.error);
