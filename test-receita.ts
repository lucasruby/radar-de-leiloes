import "dotenv/config";

async function testReceita() {
  // Receita Federal leilões
  const urls = [
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao',
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao/leiloes-realizados',
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao/leiloes-em-andamento',
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao/editais-de-leilao',
    // Possíveis APIs
    'https://www.gov.br/receitafederal/api/leiloes',
    'https://www.gov.br/api/leiloes',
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

testReceita().catch(console.error);
