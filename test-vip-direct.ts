import "dotenv/config";

async function testVipDirect() {
  // Testar possíveis endpoints da API VIP Leilões
  const urls = [
    // API REST comum
    'https://www.vipleiloes.com.br/api/leiloes',
    'https://www.vipleiloes.com.br/api/imoveis',
    'https://www.vipleiloes.com.br/api/lotes',
    'https://www.vipleiloes.com.br/api/busca',
    'https://www.vipleiloes.com.br/api/v1/leiloes',
    'https://www.vipleiloes.com.br/api/v1/imoveis',
    'https://www.vipleiloes.com.br/api/v1/lotes',
    // GraphQL
    'https://www.vipleiloes.com.br/graphql',
    // Endpoints com parâmetros
    'https://www.vipleiloes.com.br/api/leiloes?tipo=imovel&estado=SP&pagina=1',
    'https://www.vipleiloes.com.br/api/imoveis?estado=SP&pagina=1',
    'https://www.vipleiloes.com.br/busca?tipo=imovel&estado=SP',
    // Subdomínios
    'https://api.vipleiloes.com.br/leiloes',
    'https://api.vipleiloes.com.br/imoveis',
    // v2
    'https://www.vipleiloes.com.br/api/v2/leiloes',
    'https://www.vipleiloes.com.br/api/v2/imoveis',
  ];

  for (const url of urls) {
    console.log(`\n🔍 ${url}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.vipleiloes.com.br/',
          'Origin': 'https://www.vipleiloes.com.br',
        },
      });
      console.log(`   Status: ${response.status}`);
      const ct = response.headers.get('content-type');
      if (ct?.includes('json')) {
        const data = await response.json();
        console.log(`   Keys: ${Object.keys(data).join(', ')}`);
        if (data.data || data.lotes || data.items || data.results || data.leiloes || data.imoveis || Array.isArray(data)) {
          const arr = data.data || data.lotes || data.items || data.results || data.leiloes || data.imoveis || data;
          console.log(`   ✅ ARRAY: ${arr.length} items`);
          if (arr.length > 0) {
            console.log(`   First:`, JSON.stringify(arr[0], null, 2).substring(0, 1500));
          }
        }
      } else {
        const text = await response.text();
        if (text.length < 500) console.log(`   HTML: ${text.substring(0, 200)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testVipDirect().catch(console.error);
