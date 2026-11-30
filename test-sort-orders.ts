import "dotenv/config";

async function testSortOrders() {
  const baseUrl = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&pageNumber=1&pageSize=20&locale=pt_BR&filter=product.productType.id:[13]';
  
  const sortOrders = [
    'orderBy=endDate:asc',
    'orderBy=endDate:desc',
    'orderBy=initialBidValue:asc',
    'orderBy=initialBidValue:desc',
    'orderBy=createAt:desc',
    'orderBy=updateAt:desc',
    'orderBy=indexationDate:desc',
    'orderBy=lotNumber:desc',
    'orderBy=price:asc',
    'orderBy=price:desc',
  ];

  for (const orderBy of sortOrders) {
    const url = `${baseUrl}&${orderBy}`;
    console.log(`\n🔍 ${orderBy}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.superbid.net/',
          'Origin': 'https://www.superbid.net',
        },
      });
      if (response.ok) {
        const data = await response.json();
        const statusCount: Record<number, number> = {};
        data.offers?.forEach((o: any) => {
          statusCount[o.statusId] = (statusCount[o.statusId] || 0) + 1;
        });
        console.log(`   Total: ${data.total} | Status: ${JSON.stringify(statusCount)}`);
        if (data.offers && data.offers.length > 0) {
          const active = data.offers.filter((o: any) => o.statusId === 1);
          if (active.length > 0) {
            console.log(`   ✅ ${active.length} ATIVOS!`);
            active.slice(0, 3).forEach((o: any) => {
              console.log(`      ${o.product?.shortDesc?.substring(0, 60)} | ${o.priceFormatted} | ${o.endDate}`);
            });
          }
        }
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testSortOrders().catch(console.error);
