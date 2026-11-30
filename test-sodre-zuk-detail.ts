import "dotenv/config";

async function testDetail() {
  const urls = [
    // Sodré
    'https://www.sodresantoro.com.br/api/lotes',
    'https://www.sodresantoro.com.br/api/lotes?page=1&limit=20',
    'https://www.sodresantoro.com.br/api/lotes?tipo=imovel&estado=SP',
    // Zuk
    'https://www.zuk.com.br/api/leiloes',
    'https://www.zuk.com.br/api/imoveis',
    'https://www.zuk.com.br/api/lotes',
    'https://www.zuk.com.br/api/leiloes?page=1&limit=20',
    'https://www.zuk.com.br/api/imoveis?page=1&limit=20',
    'https://www.zuk.com.br/api/lotes?page=1&limit=20',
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
      console.log(`   Content-Type: ${ct}`);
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

testDetail().catch(console.error);
