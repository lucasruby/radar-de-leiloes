import "dotenv/config";

async function main() {
  // Testar o endpoint de ofertas/lotes
  // Primeiro ver o que o categories retorna
  const catUrl = 'https://offer-query.superbid.net/categories/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace';
  
  console.log('=== CATEGORIES ===');
  const catResponse = await fetch(catUrl, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://exchange.superbid.net/' },
  });
  const catData = await catResponse.json();
  console.log('Keys:', Object.keys(catData));
  console.log(JSON.stringify(catData, null, 2).substring(0, 3000));
  
  // Agora buscar ofertas/lotes - tentar endpoint de busca
  console.log('\n=== OFERTAS/LOTES ===');
  // Tentar endpoint de ofertas
  const offersUrl = 'https://offer-query.superbid.net/offers/v2/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=categoryId:104&orderBy=score:desc';
  console.log('URL:', offersUrl);
  
  const offersResponse = await fetch(offersUrl, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://exchange.superbid.net/' },
  });
  
  console.log('Status:', offersResponse.status);
  
  if (offersResponse.ok) {
    const offersData = await offersResponse.json();
    console.log('Keys:', Object.keys(offersData));
    console.log(JSON.stringify(offersData, null, 2).substring(0, 3000));
  } else {
    const text = await offersResponse.text();
    console.log('Erro:', text.substring(0, 500));
  }
  
  // Tentar buscar por productTypeId imóveis
  console.log('\n=== BUSCA POR PRODUCT TYPE ===');
  const searchUrl = 'https://offer-query.superbid.net/offers/v2/?portalId=[2,15]&locale=pt_BR&requestOrigin=marketplace&pageNumber=1&pageSize=50&filter=productTypeId:1&orderBy=score:desc';
  console.log('URL:', searchUrl);
  
  const searchResponse = await fetch(searchUrl, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://exchange.superbid.net/' },
  });
  
  console.log('Status:', searchResponse.status);
  
  if (searchResponse.ok) {
    const searchData = await searchResponse.json();
    console.log('Keys:', Object.keys(searchData));
    if (searchData.offers || searchData.data || searchData.items) {
      const arr = searchData.offers || searchData.data || searchData.items;
      console.log('Total:', arr.length);
      if (arr.length > 0) {
        console.log('Primeira oferta:', JSON.stringify(arr[0], null, 2).substring(0, 3000));
      }
    } else {
      console.log(JSON.stringify(searchData, null, 2).substring(0, 3000));
    }
  } else {
    const text = await searchResponse.text();
    console.log('Erro:', text.substring(0, 500));
  }
}

main().catch(console.error);
