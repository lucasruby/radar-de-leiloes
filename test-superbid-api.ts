import "dotenv/config";

async function main() {
  // Testar o endpoint descoberto
  const url = 'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America%2FSao_Paulo&filter=modalityId:[1,4,5,7]&pageNumber=1&pageSize=50&byPage=marketPlacePage';
  
  console.log('Testando:', url);
  
  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': 'https://www.superbid.net/',
    },
  });
  
  console.log('Status:', response.status);
  console.log('Headers:', Object.fromEntries(response.headers.entries()));
  
  if (response.ok) {
    const data = await response.json();
    console.log('\n=== ESTRUTURA DA RESPOSTA ===');
    console.log('Keys:', Object.keys(data));
    console.log('Total:', data.total);
    console.log('Start:', data.start);
    console.log('Limit:', data.limit);
    console.log('\nPrimeiro evento:');
    if (data.events && data.events.length > 0) {
      const ev = data.events[0];
      console.log(JSON.stringify(ev, null, 2).substring(0, 2000));
    }
    
    // Verificar se tem imóveis
    const imoveis = data.events?.filter((e: any) => 
      e.desc?.toLowerCase().includes('imovel') || 
      e.desc?.toLowerCase().includes('imóvel') ||
      e.desc?.toLowerCase().includes('casa') ||
      e.desc?.toLowerCase().includes('apartamento') ||
      e.desc?.toLowerCase().includes('terreno')
    ) || [];
    
    console.log(`\n📊 Eventos com imóveis: ${imoveis.length}/${data.events?.length || 0}`);
    imoveis.slice(0, 3).forEach((e: any, i: number) => {
      console.log(`\n${i+1}. ${e.desc}`);
      console.log(`   ID: ${e.id}, Portal: ${e.portalId}, Modalidade: ${e.modalityId}`);
      console.log(`   Data fim: ${e.endDate}`);
      console.log(`   Imagem: ${e.imageURL}`);
    });
  } else {
    const text = await response.text();
    console.log('Erro:', text.substring(0, 500));
  }
}

main().catch(console.error);
