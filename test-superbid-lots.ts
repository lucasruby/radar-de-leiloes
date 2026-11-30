import "dotenv/config";

async function main() {
  // Primeiro buscar eventos
  const eventsUrl = 'https://event-query.superbid.net/events/v2/?portalId=[2,15]&locale=pt_BR&timeZoneId=America%2FSao_Paulo&filter=modalityId:[1,4,5,7]&pageNumber=1&pageSize=10&byPage=marketPlacePage';
  
  const eventsResponse = await fetch(eventsUrl, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.superbid.net/' },
  });
  
  const eventsData = await eventsResponse.json();
  
  // Pegar primeiro evento com imóveis
  const imovelEvent = eventsData.events.find((e: any) => 
    e.desc?.toLowerCase().includes('imovel') || 
    e.desc?.toLowerCase().includes('imóvel') ||
    e.fullDescription?.toLowerCase().includes('casa') ||
    e.fullDescription?.toLowerCase().includes('apartamento') ||
    e.fullDescription?.toLowerCase().includes('terreno')
  );
  
  if (!imovelEvent) {
    console.log('Nenhum evento de imóvel encontrado');
    return;
  }
  
  console.log('Evento selecionado:', imovelEvent.desc, 'ID:', imovelEvent.id);
  
  // Agora buscar lotes do evento
  const lotsUrl = `https://www.superbid.net/evento/${imovelEvent.id}/lotes?pageNumber=1&pageSize=50&orderBy=lotNumber:asc;subLotNumber:asc`;
  console.log('\nTestando URL de lotes:', lotsUrl);
  
  const lotsResponse = await fetch(lotsUrl, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.superbid.net/' },
  });
  
  console.log('Status:', lotsResponse.status);
  
  if (lotsResponse.ok) {
    const lotsData = await lotsResponse.json();
    console.log('Keys:', Object.keys(lotsData));
    console.log('Total lotes:', lotsData.total || lotsData.totalItems || lotsData.data?.length);
    
    if (lotsData.data || lotsData.lots || lotsData.items) {
      const lotes = lotsData.data || lotsData.lots || lotsData.items;
      console.log('\nPrimeiro lote:');
      console.log(JSON.stringify(lotes[0], null, 2).substring(0, 3000));
    } else {
      console.log('Resposta completa:', JSON.stringify(lotsData, null, 2).substring(0, 3000));
    }
  } else {
    const text = await lotsResponse.text();
    console.log('Erro:', text.substring(0, 500));
  }
  
  // Também tentar API interna
  console.log('\n--- Tentando API interna de lotes ---');
  const apiLotsUrl = `https://api.superbid.net/v1/auctions/${imovelEvent.id}/lots?page=1&per_page=50`;
  const apiResponse = await fetch(apiLotsUrl, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0' },
  });
  console.log('API Status:', apiResponse.status);
  if (apiResponse.ok) {
    const apiData = await apiResponse.json();
    console.log('API Keys:', Object.keys(apiData));
    console.log(JSON.stringify(apiData, null, 2).substring(0, 3000));
  }
}

main().catch(console.error);
