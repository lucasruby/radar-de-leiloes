import "dotenv/config";

async function testBB() {
  // Banco do Brasil imóveis
  const urls = [
    'https://vendas.imoveisbb.com.br',
    'https://www.bb.com.br/pbb/pagina-inicial/imoveis-a-venda',
    'https://www.bb.com.br/api/imoveis',
    'https://vendas.imoveisbb.com.br/api/imoveis',
    'https://vendas.imoveisbb.com.br/api/leiloes',
  ];

  for (const url of urls) {
    console.log(`\n🔍 ${url}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json, text/html',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      console.log(`   Status: ${response.status}`);
      const ct = response.headers.get('content-type');
      console.log(`   Content-Type: ${ct}`);
      const text = await response.text();
      console.log(`   Preview: ${text.substring(0, 500)}`);
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testBB().catch(console.error);
