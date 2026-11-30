import "dotenv/config";

async function testEventsApi() {
  // Testar a API de eventos que funciona
  const urls = [
    'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America/Sao_Paulo&filter=modalityId:[1,4,5,7]&pageNumber=1&pageSize=50&byPage=marketPlacePage',
    'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America/Sao_Paulo&filter=modalityId:[1,4,5,7]&pageNumber=1&pageSize=100&byPage=marketPlacePage',
    'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America/Sao_Paulo&filter=modalityId:[1,4,5,7],productTypeId:[13]&pageNumber=1&pageSize=50&byPage=marketPlacePage',
    'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America/Sao_Paulo&pageNumber=1&pageSize=50&byPage=marketPlacePage',
    // Tentar buscar eventos de imóveis especificamente
    'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America/Sao_Paulo&filter=productTypeId:[13]&pageNumber=1&pageSize=50&byPage=marketPlacePage',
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
        console.log(`   Total: ${data.total}`);
        console.log(`   Events: ${data.events?.length || 0}`);
        if (data.events && data.events.length > 0) {
          console.log(`   Primeiro evento:`, JSON.stringify(data.events[0], null, 2).substring(0, 3000));
        }
        if (data.facetFields) {
          console.log(`   Facets:`, Object.keys(data.facetFields));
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

testEventsApi().catch(console.error);
