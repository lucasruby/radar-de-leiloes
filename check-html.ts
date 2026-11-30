import "dotenv/config";

async function main() {
  const url = 'https://venda-imoveis.caixa.gov.br/sistema/busca-imovel-resultado.asp?pagina=1';
  
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
    },
  });
  
  const html = await response.text();
  console.log("Status:", response.status);
  console.log("Tamanho HTML:", html.length);
  console.log("\n=== PRIMEIROS 5000 CHARS ===");
  console.log(html.substring(0, 5000));
}

main().catch(console.error);
