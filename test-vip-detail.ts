import "dotenv/config";

async function testVipDetail() {
  const urls = [
    'https://www.vipleiloes.com.br/api/leiloes',
    'https://www.vipleiloes.com.br/api/imoveis',
    'https://www.vipleiloes.com.br/api/lotes',
    'https://www.vipleiloes.com.br/api/busca',
    'https://www.vipleiloes.com.br/api/leiloes?tipo=imovel&estado=SP&pagina=1',
    'https://www.vipleiloes.com.br/api/imoveis?estado=SP&pagina=1',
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
        console.log(`   Full:`, JSON.stringify(data, null, 2).substring(0, 3000));
      } else {
        const text = await response.text();
        console.log(`   HTML/Text: ${text.substring(0, 500)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testVipDetail().catch(console.error);
