import "dotenv/config";

async function testOffersApi() {
  // Tentei acessar a API de ofertas com diferentes parâmetros
  const baseUrl = 'https://offer-query.superbid.net';
  
  // Testar endpoint de ofertas
  const tests = [
    // Teste 1: ofertas por evento
    `${baseUrl}/offers/v2/?eventId=782728&pageNumber=1&pageSize=30`,
    `${baseUrl}/offers/v2/?eventId=782728&pageNumber=1&pageSize=30&orderBy=lotNumber:asc;subLotNumber:asc`,
    // Teste 2: ofertas por portal
    `${baseUrl}/offers/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR`,
    `${baseUrl}/offers/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR&filter=productTypeId:[13]`,
    `${baseUrl}/offers/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR&filter=categoryId:[11810]`,
    // Teste 3: search endpoint
    `${baseUrl}/search/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR`,
    `${baseUrl}/search/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR&filter=productTypeId:[13]`,
    // Teste 4: lots endpoint
    `${baseUrl}/lots/v2/?eventId=782728&pageNumber=1&pageSize=30`,
    `${baseUrl}/lots/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR`,
    // Teste 5: items endpoint
    `${baseUrl}/items/v2/?eventId=782728&pageNumber=1&pageSize=30`,
    `${baseUrl}/items/v2/?portalId=[2,15]&pageNumber=1&pageSize=30&locale=pt_BR`,
  ];

  for (const url of tests) {
    console.log(`\n🔍 Testando: ${url}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.superbid.net/',
          'Origin': 'https://www.superbid.net',
        },
      });
      console.log(`   Status: ${response.status} ${response.statusText}`);
      const ct = response.headers.get('content-type');
      if (ct?.includes('json')) {
        const data = await response.json();
        console.log(`   Keys: ${Object.keys(data).join(', ')}`);
        if (data.offers || data.data || data.items || data.results || data.lots) {
          const arr = data.offers || data.data || data.items || data.results || data.lots;
          console.log(`   ✅ ARRAY ENCONTRADO: ${arr.length} itens`);
          if (arr.length > 0) {
            console.log(`   Primeiro:`, JSON.stringify(arr[0], null, 2).substring(0, 1500));
          }
        }
      } else {
        const text = await response.text();
        console.log(`   Response: ${text.substring(0, 200)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testOffersApi().catch(console.error);
