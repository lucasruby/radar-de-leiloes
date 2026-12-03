import "dotenv/config";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { calculateOpportunityScore } from "@/lib/utils/scoring";
import { calculateViability, DEFAULT_COSTS } from "@/lib/utils/viability";
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

export interface SuperbidConfig {
  maxPages: number;
  delayMs: number;
  estado?: string;
  categoria?: string;
  token?: string;
  onlyActive?: boolean;
  productTypeIds?: number[]; // IDs dos tipos de produto: 13=Imóveis, 14=Veículos, 15=Máquinas, etc.
}

export interface ScraperResult {
  success: boolean;
  stats: {
    totalFound: number;
    totalSaved: number;
    totalErrors: number;
  };
  errors: Array<{
    step: string;
    message: string;
    url?: string;
    lotRef?: string;
  }>;
}

interface SuperbidOffer {
  id: number;
  lotNumber: number;
  price: number;
  priceFormatted: string;
  endDate: string;
  statusId: number;
  offerStatus: {
    statusCode: number;
    giveYourBid: boolean;
    wantToKnowThePrice: boolean;
    makeYourProposal: boolean;
    closedToBids: boolean;
    sold: boolean;
    reserved: boolean;
    available: boolean;
    closed: boolean;
  };
  store: {
    id: number;
    name: string;
    logoUri?: string;
  };
  offerDetail: {
    initialBidValue: number;
    initialBidValueFormatted: string;
    currentMinBid: number;
    currentMinBidFormatted: string;
    currentMaxBid: number;
    currentMaxBidFormatted: string;
    reservedPrice: number;
    reservedPriceFormatted: string;
  };
  manager: {
    id: number;
    name: string;
  };
  auction: {
    id: number;
    desc: string;
    modalityId: number;
    modalityDesc: string;
    address?: {
      city: string;
      stateCode: string;
    };
    auctioneer?: string;
    eventPipeline?: {
      stages: Array<{
        eventId: number;
        eventDesc: string;
        beginDate: string;
        endDate: string;
        initialBidValue: number;
      }>;
    };
  };
  product: {
    productId: number;
    shortDesc: string;
    galleryJson: Array<{
      link: string;
      contentType: string;
      highlight: boolean;
    }>;
    photoCount: number;
    thumbnailUrl: string;
    detailedDescription: string;
    subCategory: {
      id: number;
      description: string;
      category: {
        id: number;
        description: string;
      };
    };
    productType: {
      id: number;
      description: string;
    };
    location: {
      street?: string;
      neighborhood?: string;
      city: string;
      state: string;
      country: string;
      locationGeo?: {
        lat: number;
        lon: number;
      };
    };
    judicial?: {
      processNumber: string;
      defendant: string;
      foro: string;
      district: string;
    };
  };
  seller?: {
    name: string;
    city: string;
  };
}

// Mapeamento de IDs de tipo de produto do Superbid
const PRODUCT_TYPE_MAP: Record<string, number> = {
  'property': 13,      // Imóveis
  'vehicle': 14,       // Veículos
  'machinery': 15,     // Máquinas e Equipamentos
  'electronics': 16,   // Eletrônicos/Informática
  'jewelry': 17,       // Joias/Relógios
  'furniture': 18,     // Móveis/Utensílios
  'other': 19,         // Outros
};

async function fetchSuperbidOffersPage(page: number, config: SuperbidConfig, productTypeId: number): Promise<{ offers: SuperbidOffer[], total: number } | null> {
  try {
    // API real do Superbid descoberta via network monitoring
    const baseUrl = 'https://offer-query.superbid.net/offers/';

    const params = new URLSearchParams({
      portalId: '[2,15]',
      pageNumber: String(page),
      pageSize: '50',
      locale: 'pt_BR',
      orderBy: 'createAt:desc', // Ordena por data de criação decrescente para pegar os mais recentes/ativos
      filter: `product.productType.id:[${productTypeId}]`,
    });

    const headers: HeadersInit = {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://www.superbid.net/',
      'Origin': 'https://www.superbid.net',
    };

    const response = await fetch(`${baseUrl}?${params.toString()}`, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      console.error(`Superbid API error (type ${productTypeId}): ${response.status} ${response.statusText}`);
      const text = await response.text();
      console.error(text.substring(0, 500));
      return null;
    }

    const data = await response.json();

    let offers = data.offers || [];

    // Filtrar apenas ativos se solicitado (statusId=1 = ativo)
    if (config.onlyActive !== false) {
      offers = offers.filter((o: SuperbidOffer) => o.statusId === 1);
    }

    // Filtrar por estado se especificado
    if (config.estado) {
      offers = offers.filter((o: SuperbidOffer) =>
        o.product?.location?.state?.toUpperCase().includes(config.estado!.toUpperCase()) ||
        o.auction?.address?.stateCode?.toUpperCase() === config.estado!.toUpperCase()
      );
    }

    return {
      offers,
      total: data.total || 0,
    };
  } catch (error) {
    console.error(`Erro ao buscar página ${page} do Superbid (type ${productTypeId}):`, error);
    return null;
  }
}

async function fetchAllProductTypes(page: number, config: SuperbidConfig): Promise<{ offers: SuperbidOffer[], total: number }> {
  const productTypeIds = config.productTypeIds || [13]; // Default apenas imóveis
  const allOffers: SuperbidOffer[] = [];
  let total = 0;

  for (const typeId of productTypeIds) {
    console.log(`  🔍 Buscando tipo de produto ${typeId}...`);
    const result = await fetchSuperbidOffersPage(page, config, typeId);
    if (result && result.offers.length > 0) {
      allOffers.push(...result.offers);
      total = Math.max(total, result.total);
      console.log(`    ✅ ${result.offers.length} ofertas`);
    } else {
      console.log(`    📭 Nenhuma oferta`);
    }
    // Pequeno delay entre tipos
    await new Promise(r => setTimeout(r, 300));
  }

  return { offers: allOffers, total };
}

function mapSuperbidToLot(offer: SuperbidOffer) {
  const product = offer.product;
  const auction = offer.auction;
  const offerDetail = offer.offerDetail;

  // Extrair imagens do galleryJson - priorizar highlight=true e tentar versões de alta resolução
  const galleryImages = product?.galleryJson || [];

  // Ordenar: highlight primeiro, depois por contentType (preferir image/*), depois manter ordem
  const sortedGallery = [...galleryImages].sort((a, b) => {
    if (a.highlight && !b.highlight) return -1;
    if (!a.highlight && b.highlight) return 1;
    return 0;
  });

  // Extrair URLs das imagens, tentando obter versões de maior resolução
  const images = sortedGallery
    .filter(g => g.link && g.contentType?.startsWith('image/'))
    .map(g => {
      let url = g.link;
      // Tentar obter versão de alta resolução se for URL do Superbid
      // URLs do Superbid costumam ter padrões como /imagens/ ou /thumbs/
      if (url.includes('superbid.net') || url.includes('superbid.com')) {
        // Substituir thumb/pequena por versão grande se possível
        url = url
          .replace(/\/thumbs?\//, '/imagens/')
          .replace(/\/small\//, '/large/')
          .replace(/\/(\d+)x(\d+)\//, '/1920x1080/')
          .replace(/_thumb(\.[^.]+)$/, '$1')
          .replace(/_small(\.[^.]+)$/, '_large$1');
      }
      return url;
    });

  // Remover duplicatas mantendo ordem
  const uniqueImages = [...new Set(images)];

  // Imagem principal: primeira do gallery (highlight) ou thumbnailUrl
  const mainImage = uniqueImages[0] || product?.thumbnailUrl || null;

  // Localização - tentar product.location primeiro, depois auction.address
  const state = product?.location?.state || auction?.address?.stateCode || '';
  const city = product?.location?.city || auction?.address?.city || '';
  const neighborhood = product?.location?.neighborhood || '';
  const address = product?.location?.street || '';

  // Coordenadas
  const latitude = product?.location?.locationGeo?.lat;
  const longitude = product?.location?.locationGeo?.lon;

  // Valores
  const minimumBid = offerDetail?.initialBidValue || offerDetail?.currentMinBid || offer.price || 0;
  // Use reservedPrice as appraisal, fallback to minimumBid if not available (DB requires appraisal_value)
  const appraisalValue = offerDetail?.reservedPrice || minimumBid || 0;
  const currentMinBid = offerDetail?.currentMinBid || 0;
  const currentMaxBid = offerDetail?.currentMaxBid || 0;
  const reservedPrice = offerDetail?.reservedPrice || 0;

  // Data do leilão - usar endDate do offer ou do auction
  const auctionDate = offer.endDate || auction?.eventPipeline?.stages[0]?.endDate || new Date().toISOString();

  // Categoria e subcategoria
  const category = product?.subCategory?.category?.description || product?.productType?.description || 'Imóvel';
  const subcategory = product?.subCategory?.description || '';

  // URL do lote no Superbid
  const lotUrl = `https://exchange.superbid.net/oferta/${product?.shortDesc?.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${offer.id}`;

  // Informações judiciais
  const judicial = product?.judicial as any;
  const judicialInfo = judicial ? {
    processNumber: judicial.processNumber,
    defendant: judicial.defendant,
    foro: judicial.foro,
    district: judicial.district,
    vara: judicial.vara,
    judge: judicial.judge,
    author: judicial.author,
    lawyer: judicial.lawyer,
    nature: judicial.nature,
    processType: judicial.processType,
    processYear: judicial.processYear,
    local: judicial.local,
  } : null;

  // Pipeline de eventos (etapas do leilão)
  const eventPipeline = auction?.eventPipeline?.stages?.map((stage: any) => ({
    eventId: stage.eventId,
    eventDesc: stage.eventDesc,
    beginDate: stage.beginDate,
    endDate: stage.endDate,
    initialBidValue: stage.initialBidValue,
    isActive: stage.isActive,
    statusId: stage.statusId,
    isAfterMarket: stage.isAfterMarket,
  })) || [];

  // Status da oferta
  const offerStatus = offer.offerStatus;

  // Vendedor
  const seller = offer.seller ? {
    name: offer.seller.name,
    city: offer.seller.city,
  } : null;

  // Leiloeiro/Gestor
  const manager = offer.manager ? {
    id: offer.manager.id,
    name: offer.manager.name,
  } : null;

  // Loja/Comitente
  const store = offer.store ? {
    id: offer.store.id,
    name: offer.store.name,
    logoUri: offer.store.logoUri,
  } : null;

  // Leilão
  const auctionInfo = auction ? {
    id: auction.id,
    name: auction.desc,
    modalityId: auction.modalityId,
    modalityDesc: auction.modalityDesc,
    auctioneer: auction.auctioneer,
    address: auction.address,
    eventPipeline: auction.eventPipeline,
  } : null;

  // Produto
  const productInfo = product ? {
    productId: product.productId,
    shortDesc: product.shortDesc,
    detailedDescription: product.detailedDescription,
    thumbnailUrl: product.thumbnailUrl,
    photoCount: product.photoCount,
    galleryJson: product.galleryJson,
    subCategory: product.subCategory,
    productType: product.productType,
    location: product.location,
    judicial: product.judicial,
  } : null;

  // Construir descrição rica
  const descriptionParts: string[] = [];

  if (product?.detailedDescription) {
    descriptionParts.push(product.detailedDescription);
  }

  if (judicial) {
    descriptionParts.push('\n--- INFORMAÇÕES JUDICIAIS ---');
    if (judicial.processNumber) descriptionParts.push(`Processo: ${judicial.processNumber}`);
    if (judicial.processType) descriptionParts.push(`Tipo: ${judicial.processType}`);
    if (judicial.processYear) descriptionParts.push(`Ano: ${judicial.processYear}`);
    if (judicial.foro) descriptionParts.push(`Foro: ${judicial.foro}`);
    if (judicial.vara) descriptionParts.push(`Vara: ${judicial.vara}`);
    if (judicial.district) descriptionParts.push(`Comarca: ${judicial.district}`);
    if (judicial.judge) descriptionParts.push(`Juiz: ${judicial.judge}`);
    if (judicial.defendant) descriptionParts.push(`Réu/Executado: ${judicial.defendant}`);
    if (judicial.author) descriptionParts.push(`Autor/Exequente: ${judicial.author}`);
    if (judicial.lawyer) descriptionParts.push(`Advogado(s): ${judicial.lawyer}`);
    if (judicial.nature) descriptionParts.push(`Natureza: ${judicial.nature}`);
    if (judicial.local) descriptionParts.push(`Local do processo: ${judicial.local}`);
  }

  if (eventPipeline.length > 0) {
    descriptionParts.push('\n--- ETAPAS DO LEILÃO ---');
    eventPipeline.forEach((stage, idx) => {
      const status = stage.isActive ? ' (ATIVA)' : '';
      descriptionParts.push(`${idx + 1}. ${stage.eventDesc}${status}`);
      descriptionParts.push(`   Início: ${stage.beginDate} | Fim: ${stage.endDate}`);
      descriptionParts.push(`   Lance inicial: R$ ${Number(stage.initialBidValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
    });
  }

  if (auctionInfo) {
    descriptionParts.push('\n--- DADOS DO LEILÃO ---');
    if (auctionInfo.name) descriptionParts.push(`Leilão: ${auctionInfo.name}`);
    if (auctionInfo.auctioneer) descriptionParts.push(`Leiloeiro: ${auctionInfo.auctioneer}`);
    if (auctionInfo.modalityDesc) descriptionParts.push(`Modalidade: ${auctionInfo.modalityDesc}`);
    if (auctionInfo.address?.city && auctionInfo.address?.stateCode) {
      descriptionParts.push(`Local: ${auctionInfo.address.city}/${auctionInfo.address.stateCode}`);
    }
  }

  if (seller) {
    descriptionParts.push('\n--- VENDEDOR ---');
    if (seller.name) descriptionParts.push(`Nome: ${seller.name}`);
    if (seller.city) descriptionParts.push(`Cidade: ${seller.city}`);
  }

  if (manager) {
    descriptionParts.push('\n--- GESTOR/LEILOEIRO ---');
    if (manager.name) descriptionParts.push(`${manager.name}`);
  }

  if (store) {
    descriptionParts.push('\n--- COMITENTE ---');
    if (store.name) descriptionParts.push(`${store.name}`);
  }

  // Adicionar informações de valor
  descriptionParts.push('\n--- VALORES ---');
  if (appraisalValue > 0) descriptionParts.push(`Valor de avaliação: R$ ${Number(appraisalValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  if (minimumBid > 0) descriptionParts.push(`Lance mínimo inicial: R$ ${Number(minimumBid).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  if (currentMinBid > 0 && currentMinBid !== minimumBid) descriptionParts.push(`Lance mínimo atual: R$ ${Number(currentMinBid).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  if (currentMaxBid > 0) descriptionParts.push(`Maior lance atual: R$ ${Number(currentMaxBid).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  if (reservedPrice > 0 && reservedPrice !== appraisalValue) descriptionParts.push(`Preço reservado: R$ ${Number(reservedPrice).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  if (appraisalValue > 0 && minimumBid > 0) {
    const discount = Math.round(((appraisalValue - minimumBid) / appraisalValue) * 100);
    descriptionParts.push(`Desconto: ${discount}%`);
  }

  const fullDescription = descriptionParts.join('\n');

  const attrs: any = {
    sourceUrl: lotUrl,
    offerId: offer.id,
    lotNumber: offer.lotNumber,
    category: category,
    subcategory: subcategory,
    productType: product?.productType?.description,
    productTypeId: product?.productType?.id,
    categoryId: product?.subCategory?.category?.id,
    subCategoryId: product?.subCategory?.id,
    auctionId: auction?.id,
    auctionName: auction?.desc,
    auctionModalityId: auction?.modalityId,
    auctionModality: auction?.modalityDesc,
    auctioneer: auction?.auctioneer,
    storeId: offer.store?.id,
    storeName: offer.store?.name,
    managerId: offer.manager?.id,
    managerName: offer.manager?.name,
    sellerName: offer.seller?.name,
    sellerCity: offer.seller?.city,
    judicial: judicialInfo,
    allImages: images,
    detailedDescription: product?.detailedDescription,
    offerStatus: offerStatus,
    currentMinBid: currentMinBid,
    currentMaxBid: currentMaxBid,
    reservedPrice: reservedPrice,
    latitude,
    longitude,
    neighborhood,
    address,
    eventPipeline: eventPipeline,
    auctionInfo: auctionInfo,
    seller: seller,
    manager: manager,
    store: store,
    productInfo: productInfo,
  };

  // Determinar tipo de ativo baseado no productType.id e subCategory
  // Mapeamento baseado nos productTypes reais da API Superbid:
  // 13 = Imóveis
  // 14 = Industrial, Máquinas & Equipamentos
  // 16 = Movimentação & Transporte
  // 17 = Sucatas, Materiais & Resíduos
  let assetType = 'property';
  const productTypeId = product?.productType?.id;
  const subCategoryDesc = product?.subCategory?.description?.toLowerCase() || '';
  const categoryLower = category.toLowerCase();
  const subcategoryLower = subcategory.toLowerCase();

  // Mapeamento por productType.id + subCategory
  switch (productTypeId) {
    case 13: // Imóveis
      assetType = 'property';
      break;

    case 14: // Industrial, Máquinas & Equipamentos
      // Verificar subcategorias específicas que podem ser veículos
      if (subCategoryDesc.includes('veícul') || subCategoryDesc.includes('veiculo') ||
          subCategoryDesc.includes('caminh') || subCategoryDesc.includes('trator') ||
          subCategoryDesc.includes('guincho') || subCategoryDesc.includes('empilhadeira') ||
          subCategoryDesc.includes('plataforma') || subCategoryDesc.includes('guindaste')) {
        assetType = 'vehicle';
      } else {
        assetType = 'machinery';
      }
      break;

    case 16: // Movimentação & Transporte → Veículos/Equipamentos de transporte
      assetType = 'vehicle';
      break;

    case 17: // Sucatas, Materiais & Resíduos → depende da subcategoria
      if (subCategoryDesc.includes('eletrônic') || subCategoryDesc.includes('informátic') ||
          subCategoryDesc.includes('informatica') || subCategoryDesc.includes('eletrodomest')) {
        assetType = 'electronics';
      } else if (subCategoryDesc.includes('móvel') || subCategoryDesc.includes('movel') ||
                 subCategoryDesc.includes('armário') || subCategoryDesc.includes('armario') ||
                 subCategoryDesc.includes('estante') || subCategoryDesc.includes('mobili')) {
        assetType = 'furniture';
      } else if (subCategoryDesc.includes('joia') || subCategoryDesc.includes('relóg') ||
                 subCategoryDesc.includes('relogio') || subCategoryDesc.includes('luxo') ||
                 subCategoryDesc.includes('ouro') || subCategoryDesc.includes('prata') ||
                 subCategoryDesc.includes('diamante')) {
        assetType = 'jewelry';
      } else {
        // Sucata ferrosa, metálica, máquinas, equipamentos, materiais → machinery
        assetType = 'machinery';
      }
      break;

    default:
      // Fallback: usar lógica baseada em strings (compatibilidade)
      if (categoryLower.includes('veícul') || categoryLower.includes('veiculo') ||
          productTypeId === 14 && (subcategoryLower.includes('veícul') || subcategoryLower.includes('veiculo') ||
          subcategoryLower.includes('caminh') || subcategoryLower.includes('guincho'))) {
        assetType = 'vehicle';
      } else if (categoryLower.includes('joia') || categoryLower.includes('relóg') || categoryLower.includes('relog') ||
                 subCategoryDesc.includes('joia') || subCategoryDesc.includes('relógio') || subCategoryDesc.includes('relogio')) {
        assetType = 'jewelry';
      } else if (categoryLower.includes('eletrônic') || categoryLower.includes('eletron') ||
                 categoryLower.includes('informátic') || categoryLower.includes('informatica') ||
                 subCategoryDesc.includes('informática') || subCategoryDesc.includes('eletrônicos') ||
                 subCategoryDesc.includes('eletronicos') || subCategoryDesc.includes('eletrodomésticos') ||
                 subCategoryDesc.includes('eletrodomesticos')) {
        assetType = 'electronics';
      } else if (categoryLower.includes('móvel') || categoryLower.includes('movel') ||
                 subCategoryDesc.includes('móvel') || subCategoryDesc.includes('movel')) {
        assetType = 'furniture';
      } else {
        assetType = 'machinery';
      }
      break;
  }

  return {
    source: 'superbid',
    source_lot_ref: String(offer.id),
    asset_type: assetType,
    title: product?.shortDesc || `Lote ${offer.lotNumber} - ${auction?.desc}`,
    description: fullDescription || product?.detailedDescription || product?.shortDesc || '',
    state: state,
    city: city.replace(/ - .+$/, ''), // Remove " - SP" do final
    appraisal_value: appraisalValue > 0 ? new Prisma.Decimal(appraisalValue) : null,
    minimum_bid: minimumBid > 0 ? new Prisma.Decimal(minimumBid) : null,
    discount_pct: appraisalValue > 0 && minimumBid > 0
      ? new Prisma.Decimal(Math.round(((appraisalValue - minimumBid) / appraisalValue) * 100))
      : null,
    auction_date: new Date(auctionDate),
    auction_modality: auction?.modalityDesc || 'online',
    image_url: mainImage,
    attributes: attrs,
    raw_payload: offer,
  };
}

async function saveLot(lotData: any, imageHandler?: ImageHandler): Promise<boolean> {
  try {
    // Calcular opportunity_score antes de salvar
    const discountPct = lotData.discount_pct ? Number(lotData.discount_pct) : 0;
    const assetType = lotData.asset_type as "property" | "vehicle";

    // Extrair fatores de risco dos attributes
    const attrs = lotData.attributes || {};
    const isCapital = attrs.neighborhood ? false : attrs.city?.toLowerCase().includes('capital') || false;
    const condition = attrs.condition || attrs.currentCondition || 'unknown';
    const occupied = attrs.occupancy === 'occupied' || attrs.occupied === true;
    const hasLiens = attrs.judicial || attrs.hasLiens || false;
    const auctionModality = lotData.auction_modality || 'online';

    const scoreResult = calculateOpportunityScore({
      discountPct,
      assetType,
      riskFactors: {
        occupied,
        hasLiens,
        vehicleYear: attrs.year ? Number(attrs.year) : undefined,
        mileage: attrs.mileage ? Number(attrs.mileage) : undefined,
        condition: condition as "good" | "fair" | "poor" | "unknown",
        auctionModality: auctionModality as "online" | "presencial" | "misto",
        isCapital,
      }
    });

    const lotDataWithScore = {
      ...lotData,
      opportunity_score: scoreResult.score,
    };

    // Process images with ImageHandler if provided
    let processedImageUrl = lotData.image_url || null;
    let allImages: string[] = lotData.attributes?.allImages || [];
    if (imageHandler && allImages.length > 0) {
      console.log(`  🖼️  Processando ${allImages.length} imagens...`);
      const processedImages = await imageHandler.processImages(allImages);
      const localPaths: string[] = [];
      processedImages.forEach((localPath) => {
        if (localPath) localPaths.push(localPath);
      });
      if (localPaths.length > 0) {
        processedImageUrl = localPaths[0];
        allImages = localPaths;
        console.log(`  ✅ ${localPaths.length} imagens baixadas e cacheadas`);
      }
    }

    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: lotDataWithScore.source,
          source_lot_ref: lotDataWithScore.source_lot_ref,
        }
      },
    });

    let lotId: string;
    let isNewLot = false;

    if (existing) {
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: lotDataWithScore.source,
            source_lot_ref: lotDataWithScore.source_lot_ref,
          }
        },
        data: {
          title: lotDataWithScore.title,
          description: lotDataWithScore.description,
          asset_type: lotDataWithScore.asset_type,
          state: lotDataWithScore.state,
          city: lotDataWithScore.city,
          appraisal_value: lotDataWithScore.appraisal_value,
          minimum_bid: lotDataWithScore.minimum_bid,
          discount_pct: lotDataWithScore.discount_pct,
          opportunity_score: lotDataWithScore.opportunity_score,
          auction_date: lotDataWithScore.auction_date,
          auction_modality: lotDataWithScore.auction_modality,
          image_url: processedImageUrl,
          attributes: { ...lotDataWithScore.attributes, allImages },
          updated_at: new Date(),
        },
      });
      lotId = existing.lot_id;
      console.log(`  🔄 Atualizado: ${lotDataWithScore.source_lot_ref} - ${lotDataWithScore.title.substring(0, 60)} (Score: ${scoreResult.score})`);
    } else {
      const created = await db.lot.create({
        data: lotDataWithScore,
      });
      lotId = created.lot_id;
      isNewLot = true;
      console.log(`  ✅ Salvo: ${lotDataWithScore.source_lot_ref} - ${lotDataWithScore.title.substring(0, 60)} (Score: ${scoreResult.score})`);
    }

    // Create default viability if it doesn't exist and lot has appraisal value
    if (lotId && lotDataWithScore.appraisal_value) {
      const existingViability = await db.lotViability.findUnique({ where: { lot_id: lotId } });
      if (!existingViability) {
        const appraisalValue = Number(lotDataWithScore.appraisal_value);
        const viabilityResult = calculateViability({
          appraisalValue,
          desiredDiscountPct: 30,
        });
        await db.lotViability.create({
          data: {
            lot_id: lotId,
            name: 'Moderado (padrão)',
            desired_discount_pct: 30,
            itbi_pct: DEFAULT_COSTS.itbi_pct,
            registro_cost: DEFAULT_COSTS.registro,
            condominio_debt: 0,
            iptu_debt: 0,
            commission_pct: DEFAULT_COSTS.commission_pct,
            renovation_cost: 0,
            max_bid: viabilityResult.max_bid,
            total_cost: viabilityResult.total_cost,
            roi_pct: viabilityResult.roi_pct ?? null,
            break_even_months: viabilityResult.break_even_months ?? null,
            appraisal_pct: viabilityResult.appraisal_pct,
          }
        });
        console.log(`  💰 Viabilidade padrão criada para lote ${lotId}`);
      }
    }

    return true;
  } catch (error) {
    console.error(`Erro ao salvar lote ${lotData.source_lot_ref}:`, error);
    return false;
  }
}

export async function runSuperbidScraper(config: SuperbidConfig): Promise<ScraperResult> {
  const result: ScraperResult = {
    success: false,
    stats: { totalFound: 0, totalSaved: 0, totalErrors: 0 },
    errors: [],
  };

  try {
    console.log('🚀 Iniciando scraper Superbid API (offer-query)...');

    // Initialize ImageHandler for downloading and caching images
    const imageHandler = new ImageHandler({
      cacheDir: '.cache/images',
      maxSizeBytes: 10 * 1024 * 1024,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      parallelDownloads: 3,
      timeoutMs: 15000,
      optimize: { maxWidth: 1920, maxHeight: 1080, quality: 80, format: 'webp' },
    });
    console.log(`📄 Máximo de páginas: ${config.maxPages}`);
    if (config.estado) console.log(`🗺️  Estado: ${config.estado}`);
    console.log(`🎯 Apenas ativos: ${config.onlyActive !== false ? 'Sim' : 'Não'}`);
    const productTypeIds = config.productTypeIds || [13];
    console.log(`📦 Tipos de produto: ${productTypeIds.join(', ')}`);

    // Testar conexão com todos os tipos
    console.log('\n🔍 Testando conexão com API Superbid...');
    let hasResults = false;
    let firstPageResult = null;
    for (const typeId of productTypeIds) {
      const firstPage = await fetchSuperbidOffersPage(1, config, typeId);
      if (firstPage && firstPage.offers.length > 0) {
        console.log(`✅ API funcionando para tipo ${typeId}! Total: ${firstPage.total}, Ofertas ativas: ${firstPage.offers.length}`);
        hasResults = true;
        firstPageResult = firstPage;
        break;
      } else {
        console.log(`  📭 Tipo ${typeId}: sem ofertas na página 1`);
      }
    }

    if (!hasResults || !firstPageResult) {
      result.errors.push({
        step: 'api_test',
        message: 'Superbid API não retornou ofertas para nenhum tipo de produto',
      });
      return result;
    }

    console.log(`✅ API funcionando! Total: ${firstPageResult.total}`);
    console.log(`   Ofertas ativas na página 1: ${firstPageResult.offers.length}`);

    let currentPage = 1;

    while (currentPage <= config.maxPages) {
      console.log(`\n📖 Processando página ${currentPage}/${config.maxPages}...`);

      const pageData = await fetchAllProductTypes(currentPage, config);
      if (!pageData || pageData.offers.length === 0) {
        console.log('  📭 Nenhuma oferta nesta página');
        break;
      }

      result.stats.totalFound += pageData.offers.length;
      console.log(`  🔑 Encontradas ${pageData.offers.length} ofertas ativas`);

      for (const offer of pageData.offers) {
        try {
          const lotData = mapSuperbidToLot(offer);
          const saved = await saveLot(lotData, imageHandler);
          if (saved) {
            result.stats.totalSaved++;
          } else {
            result.stats.totalErrors++;
            result.errors.push({
              step: 'save',
              message: `Falha ao salvar oferta ${offer.id}`,
              lotRef: String(offer.id),
            });
          }
        } catch (error) {
          result.stats.totalErrors++;
          result.errors.push({
            step: 'map',
            message: `Erro ao processar oferta: ${error}`,
            lotRef: String(offer.id),
          });
        }
      }

      currentPage++;

      if (currentPage <= config.maxPages) {
        await new Promise(resolve => setTimeout(resolve, config.delayMs));
      }
    }

    result.success = result.stats.totalSaved > 0;

    console.log('\n✅ Scraping Superbid concluído!');
    console.log(`   Total encontradas: ${result.stats.totalFound}`);
    console.log(`   Lotes salvos: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper Superbid:', error);
    result.success = false;
    result.errors.push({
      step: 'fatal',
      message: String(error),
    });
  } finally {
    await db.$disconnect();
  }

  return result;
}