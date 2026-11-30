// @ts-nocheck
import "dotenv/config";

async function main() {
  // Tentar diferentes endpoints de ofertas
  const endpoints = [
    'https://offer-query.superbid.net/offers/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:13&orderBy=score:desc',
    'https://offer-query.superbid.net/offers/v1/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:13&orderBy=score:desc',
    'https://offer-query.superbid.net/search/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:13&orderBy=score:desc',
    'https://offer-query.superbid.net/offers/v2/search?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:13&orderBy=score:desc',
    'https://offer-query.superbid.net/offers?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:13&orderBy=score:desc',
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
        if (data.offers || data.data || data.items || data.results) {
          const arr = data.offers || data.data || data.items || data.results;
          console.log('Total items:', arr.length);
          if (arr.length > 0) {
            console.log('Primeiro:', JSON.stringify(arr[0], null, 2).substring(0, 2000));
          }
        } else {
          console.log(JSON.stringify(data, null, 2).substring(0, 2000));
        }
        break; // Parar no primeiro que funcionar
      } else {
        const text = await response.text();
        console.log('Erro:', text.substring(0, 200));
      }
    } catch (e) {
      console.log('Fetch error:', e.message);
    }
  }
  
  // Também testar com categoryId específico (Terrenos = 11810)
  console.log('\n=== TESTANDO COM CATEGORY ID TERRENOS (11810) ===');
  const catUrl = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=categoryId:11810&orderBy=score:desc';
  
  try {
    const response = await fetch(catUrl, {
      headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://exchange.superbid.net/' },
    });
    console.log('Status:', response.status);
    if (response.ok) {
      const data = await response.json();
      console.log('Keys:', Object.keys(data));
      if (data.offers || data.data || data.items || data.results) {
        const arr = data.offers || data.data || data.items || data.results;
        console.log('Total items:', arr.length);
        if (arr.length > 0) {
          console.log('Primeiro:', JSON.stringify(arr[0], null, 2).substring(0, 2000));
        }
      } else {
        console.log(JSON.stringify(data, null, 2).substring(0, 2000));
      }
    } else {
      const text = await response.text();
      console.log('Erro:', text.substring(0, 200));
    }
  } catch (e) {
    console.log('Fetch error:', e.message);
  }
}

main().catch(console.error);
