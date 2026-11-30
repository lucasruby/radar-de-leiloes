import "dotenv/config";

async function testOffersFilters() {
  // Verificar facetFields para saber quais filtros são válidos
  const url = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&pageNumber=1&pageSize=1&locale=pt_BR';
  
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
      console.log('=== FACET FIELDS ===');
      console.log(JSON.stringify(data.facetFields, null, 2));
      
      console.log('\n=== STATS FIELDS ===');
      console.log(JSON.stringify(data.statsFields, null, 2));
      
      console.log('\n=== QUERY ===');
      console.log(JSON.stringify(data.query, null, 2));
      
      console.log('\n=== SEOTITLE ===');
      console.log(data.seoTitle);
      
      console.log('\n=== TOTAL ===');
      console.log(data.total);
    }
  } catch (error) {
    console.error(error);
  }
}

testOffersFilters().catch(console.error);
