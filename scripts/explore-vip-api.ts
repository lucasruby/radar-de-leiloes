// @ts-nocheck
import fetch from "node-fetch";

async function testVipApi() {
  const url = 'https://www.leilaovip.com.br/agenda?handler=pesquisarEventos';

  const formData = new URLSearchParams({
    'Filtro.LocalEstadoId': '',
    'Filtro.LocalCidade': '',
    'Filtro.ComitenteId': '',
    'Filtro.Segmento': '',
    'Filtro.EventoCodigo': '',
    'Filtro.CurrentPage': '1'
  });

  console.log('Chamando API VIP Leilões...');

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest',
        'Origin': 'https://www.leilaovip.com.br',
        'Referer': 'https://www.leilaovip.com.br/agenda'
      },
      body: formData.toString()
    });

    console.log('Status:', response.status);
    console.log('Headers:', Object.fromEntries(response.headers.entries()));

    const text = await response.text();
    console.log('\n=== Resposta (primeiros 5000 chars) ===');
    console.log(text.substring(0, 5000));

    // Tentar parsear JSON
    try {
      const json = JSON.parse(text);
      console.log('\n=== JSON Parsed ===');
      console.log(JSON.stringify(json, null, 2).substring(0, 5000));
    } catch (e) {
      console.log('\nNão é JSON válido, pode ser HTML');
    }

  } catch (error) {
    console.error('Erro:', error);
  }
}

testVipApi();
