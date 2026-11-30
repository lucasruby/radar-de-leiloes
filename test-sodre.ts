import "dotenv/config";

async function testSodreDirect() {
  // Testar possíveis endpoints da API Sodré Santoro
  const urls = [
    // API REST comum
    'https://www.sodresantoro.com.br/api/leiloes',
    'https://www.sodresantoro.com.br/api/imoveis',
    'https://www.sodresantoro.com.br/api/lotes',
    'https://www.sodresantoro.com.br/api/busca',
    'https://www.sodresantoro.com.br/api/v1/leiloes',
    'https://www.sodresantoro.com.br/api/v1/imoveis',
    'https://www.sodresantoro.com.br/api/v1/lotes',
    // Com parâmetros
    'https://www.sodresantoro.com.br/api/leiloes?tipo=imovel&estado=SP&pagina=1',
    'https://www.sodresantoro.com.br/api/imoveis?estado=SP&pagina=1',
    // Subdomínios
    'https://api.sodresantoro.com.br/leiloes',
    'https://api.sodresantoro.com.br/imoveis',
    // Zuk
    'https://www.zuk.com.br/api/leiloes',
    'https://www.zuk.com.br/api/imoveis',
    'https://www.zuk.com.br/api/lotes',
    'https://api.zuk.com.br/leiloes',
    'https://api.zuk.com.br/imoveis',
    // Freitas
    'https://www.freitasleiloes.com.br/api/leiloes',
    'https://www.freitasleiloes.com.br/api/imoveis',
    'https://www.freitasleiloes.com.br/api/lotes',
    'https://api.freitasleiloes.com.br/leiloes',
  ];

  for (const url of urls) {
    console.log(`\n🔍 ${url}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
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
        if (text.length < 300) console.log(`   ${text.substring(0, 200)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testSodreDirect().catch(console.error);
