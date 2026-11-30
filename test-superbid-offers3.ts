// @ts-nocheck
import "dotenv/config";

async function main() {
  // Tentar diferentes formatos de filtro baseados no events API
  const endpoints = [
    // Formato array como no events
    'https://offer-query.superbid.net/offers/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:[13]&orderBy=score:desc',
    'https://offer-query.superbid.net/offers/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=categoryId:[11810]&orderBy=score:desc',
    // Sem filter, apenas productTypeId como parâmetro direto
    'https://offer-query.superbid.net/offers/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&productTypeId=13&orderBy=score:desc',
    'https://offer-query.superbid.net/offers/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&categoryId=11810&orderBy=score:desc',
    // Endpoint de busca diferente
    'https://offer-query.superbid.net/offers/v2/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&productTypeId=13&orderBy=score:desc',
  ];
  
  for (const url of endpoints) {
    console.log(`\n=== TESTANDO: ${url} ===`);
    try {
      const response = await fetch(url, {
        headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://exchange.superbid.net/' },
      });
      console.log('Status:', response.status);
      if (response.ok) {
        const data = await response.json();
        console.log('Keys:', Object.keys(data));
        if (data.offers || data.data || data.items || data.results || data.offers) {
          const arr = data.offers || data.data || data.items || data.results;
          console.log('Total items:', arr.length);
          if (arr.length > 0) {
            console.log('Primeiro:', JSON.stringify(arr[0], null, 2).substring(0, 2000));
          }
        } else {
          console.log(JSON.stringify(data, null, 2).substring(0, 2000));
        }
        break;
      } else {
        const text = await response.text();
        console.log('Erro:', text.substring(0, 200));
      }
    } catch (e) {
      console.log('Fetch error:', e.message);
    }
  }
}

main().catch(console.error);
