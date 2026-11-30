import "dotenv/config";

async function testOfferStructure() {
  // Pegar algumas ofertas e analisar a estrutura completa
  const url = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&pageNumber=1&pageSize=10&locale=pt_BR&orderBy=lotNumber:asc;subLotNumber:asc';
  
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
      console.log(`Total: ${data.total}`);
      console.log(`\n=== ESTRUTURA COMPLETA DA PRIMEIRA OFERTA ===\n`);
      if (data.offers && data.offers.length > 0) {
        console.log(JSON.stringify(data.offers[0], null, 2));
      }
    }
  } catch (error) {
    console.error(error);
  }
}

testOfferStructure().catch(console.error);
