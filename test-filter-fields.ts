import "dotenv/config";

async function testFilterFields() {
  // Testar diferentes nomes de campo no filter
  const baseUrl = 'https://offer-query.superbid.net/offers/?portalId=[2,15]&pageNumber=1&pageSize=5&locale=pt_BR';
  
  const filters = [
    // Baseado na estrutura do product
    'filter=productTypeId:[13]',
    'filter=product.type.id:[13]',
    'filter=product.productType.id:[13]',
    'filter=productType:[13]',
    // Category
    'filter=categoryId:[10119]',
    'filter=productCategoryId:[10119]',
    'filter=product.category.id:[10119]',
    'filter=category:[10119]',
    // SubCategory
    'filter=subCategoryId:[10120]',
    'filter=productSubCategoryId:[10120]',
    'filter=product.subCategory.id:[10120]',
    // Auction
    'filter=auctionId:[229522]',
    'filter=auction.id:[229522]',
    // Modality
    'filter=modalityId:[4]',
    'filter=auction.modalityId:[4]',
    // Status (já funciona)
    'filter=statusId:[1]',
    // ProductType description
    'filter=productTypeDescription:[Imóveis]',
    // Tentar sem array
    'filter=productTypeId:13',
    'filter=categoryId:10119',
    'filter=modalityId:4',
    'filter=statusId:1',
  ];

  for (const filter of filters) {
    const url = `${baseUrl}&${filter}`;
    console.log(`\n🔍 ${filter}`);
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.superbid.net/',
          'Origin': 'https://www.superbid.net',
        },
      });
      console.log(`   Status: ${response.status}`);
      if (response.ok) {
        const data = await response.json();
        console.log(`   Total: ${data.total}`);
        console.log(`   Offers: ${data.offers?.length || 0}`);
        if (data.offers && data.offers.length > 0) {
          console.log(`   First productType: ${data.offers[0].product?.productType?.id}`);
          console.log(`   First category: ${data.offers[0].product?.category?.id}`);
          console.log(`   First subCategory: ${data.offers[0].product?.subCategory?.id}`);
          console.log(`   First modality: ${data.offers[0].auction?.modalityId}`);
          console.log(`   First status: ${data.offers[0].statusId}`);
        }
      } else {
        const text = await response.text();
        console.log(`   Error: ${text.substring(0, 100)}`);
      }
    } catch (error) {
      console.log(`   Erro: ${error}`);
    }
  }
}

testFilterFields().catch(console.error);
