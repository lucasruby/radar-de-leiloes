/**
 * Seed de dados de teste para E2E
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import "dotenv/config";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Iniciando seed de teste...");

  // Limpa dados de teste anteriores
  await prisma.lot.deleteMany({
    where: { event_id: "test-event-id" },
  });
  await prisma.event.deleteMany({
    where: { event_id: "test-event-id" },
  });

  // Cria evento de teste
  const event = await prisma.event.create({
    data: {
      event_id: "test-event-id",
      source: "vip_leiloes",
      source_event_ref: "vip-test-001",
      title: "Leilão VIP Teste - São Paulo",
      description: "Grande leilão de imóveis e veículos em São Paulo",
      image_url: "https://example.com/event-banner.jpg",
      event_date: new Date("2025-12-15T10:00:00.000Z"),
      event_type: "extrajudicial",
      modality: "online",
      location_city: "São Paulo",
      location_state: "SP",
      location_venue: "Centro de Convenções Rebouças",
      organizer: "VIP Leilões",
      organizer_logo: "https://example.com/vip-logo.png",
      status: "active",
      total_lots: 10,
      source_url: "https://vipleiloes.com.br/evento/teste",
      attributes: { categories: ["property", "vehicle"] },
    },
  });

  console.log("✅ Evento criado:", event.title);

  // Cria lotes de teste para cada tipo de ativo
  const lots = [
    // Imóveis
    {
      lot_id: "test-lot-property-1",
      source: "vip_leiloes",
      source_lot_ref: "vip-prop-001",
      asset_type: "property",
      title: "Apartamento 3 quartos - Jardins, SP",
      description: "Apartamento de alto padrão no bairro Jardins",
      appraisal_value: 850000,
      minimum_bid: 595000,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Jardins",
      address: "Rua Oscar Freire, 123",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://vipleiloes.com.br/edital/prop-001.pdf",
      edital_pdf_path: "/pdfs/edital-prop-001.pdf",
      image_url: "https://example.com/apt-jardins.jpg",
      attributes: {
        property_type: "Apartamento",
        area_m2: 120,
        bedrooms: 3,
        parking_spaces: 2,
      },
      raw_payload: {},
      event_id: "test-event-id",
    },
    {
      lot_id: "test-lot-property-2",
      source: "caixa",
      source_lot_ref: "caixa-prop-002",
      asset_type: "property",
      title: "Casa 4 quartos - Alphaville, SP",
      description: "Casa em condomínio fechado com piscina",
      appraisal_value: 1200000,
      minimum_bid: 720000,
      discount_pct: 40,
      state: "SP",
      city: "Barueri",
      neighborhood: "Alphaville",
      address: "Alameda Rio Negro, 456",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://caixa.gov.br/edital/prop-002.pdf",
      image_url: "https://example.com/casa-alphaville.jpg",
      attributes: {
        property_type: "Casa",
        area_m2: 350,
        bedrooms: 4,
        parking_spaces: 4,
      },
      raw_payload: {},
      event_id: "test-event-id",
    },
    {
      lot_id: "test-lot-property-3",
      source: "tribunal",
      source_lot_ref: "tj-prop-003",
      asset_type: "property",
      title: "Terreno 500m² - Campinas, SP",
      description: "Terreno plano em região valorizada",
      appraisal_value: 300000,
      minimum_bid: 150000,
      discount_pct: 50,
      state: "SP",
      city: "Campinas",
      neighborhood: "Cambuí",
      address: "Av. Norte-Sul, 789",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "presencial",
      edital_url: "https://tjsp.jus.br/edital/prop-003.pdf",
      image_url: "https://example.com/terreno-campinas.jpg",
      attributes: {
        property_type: "Terreno",
        area_m2: 500,
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Veículos
    {
      lot_id: "test-lot-vehicle-1",
      source: "detran",
      source_lot_ref: "detran-veh-001",
      asset_type: "vehicle",
      title: "Honda Civic 2022 - Prata",
      description: "Sedan completo, baixa quilometragem",
      appraisal_value: 145000,
      minimum_bid: 101500,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Vila Olímpia",
      address: "Av. Brigadeiro Faria Lima, 1000",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://detran.sp.gov.br/edital/veh-001.pdf",
      image_url: "https://example.com/civic-2022.jpg",
      attributes: {
        brand: "Honda",
        model: "Civic",
        year: 2022,
        mileage: 25000,
        fuel_type: "Flex",
        vehicle_type: "car",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },
    {
      lot_id: "test-lot-vehicle-2",
      source: "superbid",
      source_lot_ref: "superbid-veh-002",
      asset_type: "vehicle",
      title: "Yamaha MT-07 2021 - Preta",
      description: "Motocicleta naked em excelente estado",
      appraisal_value: 42000,
      minimum_bid: 29400,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Pinheiros",
      address: "Rua dos Pinheiros, 500",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://superbid.net/edital/veh-002.pdf",
      image_url: "https://example.com/mt07-2021.jpg",
      attributes: {
        brand: "Yamaha",
        model: "MT-07",
        year: 2021,
        mileage: 8000,
        fuel_type: "Gasolina",
        vehicle_type: "motorcycle",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Eletrônicos
    {
      lot_id: "test-lot-electronics-1",
      source: "receita",
      source_lot_ref: "receita-elec-001",
      asset_type: "electronics",
      title: "iPhone 15 Pro Max 256GB - Titânio",
      description: "Smartphone Apple lacrado na caixa",
      appraisal_value: 9500,
      minimum_bid: 6650,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Centro",
      address: "Rua 25 de Março, 100",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://receita.fazenda.gov.br/edital/elec-001.pdf",
      image_url: "https://example.com/iphone15pro.jpg",
      attributes: {
        brand: "Apple",
        model: "iPhone 15 Pro Max",
        electronics_type: "Smartphone",
        condition: "Novo",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },
    {
      lot_id: "test-lot-electronics-2",
      source: "freitas",
      source_lot_ref: "freitas-elec-002",
      asset_type: "electronics",
      title: "MacBook Pro 14 M3 512GB - Espacial",
      description: "Notebook Apple profissional",
      appraisal_value: 18000,
      minimum_bid: 12600,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Itaim Bibi",
      address: "Av. Juscelino Kubitschek, 200",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://freitasleiloes.com.br/edital/elec-002.pdf",
      image_url: "https://example.com/macbookpro.jpg",
      attributes: {
        brand: "Apple",
        model: "MacBook Pro 14",
        electronics_type: "Notebook",
        condition: "Novo",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Joias
    {
      lot_id: "test-lot-jewelry-1",
      source: "sodre",
      source_lot_ref: "sodre-jew-001",
      asset_type: "jewelry",
      title: "Anel Solitário Diamante 1ct Ouro 18k",
      description: "Joia certificada com certificado GIA",
      appraisal_value: 45000,
      minimum_bid: 27000,
      discount_pct: 40,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Jardins",
      address: "Rua Haddock Lobo, 300",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://sodresantoro.com.br/edital/jew-001.pdf",
      image_url: "https://example.com/anel-diamante.jpg",
      attributes: {
        jewelry_type: "Anel",
        material: "Ouro 18k",
        karat: 18,
        gemstone: "Diamante 1ct",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Móveis
    {
      lot_id: "test-lot-furniture-1",
      source: "zuk",
      source_lot_ref: "zuk-furn-001",
      asset_type: "furniture",
      title: "Sofá Chesterfield Couro Legítimo 3 Lugares",
      description: "Móvel clássico inglês em couro natural",
      appraisal_value: 12000,
      minimum_bid: 7200,
      discount_pct: 40,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Vila Madalena",
      address: "Rua Aspicuelta, 400",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "presencial",
      edital_url: "https://zuk.com.br/edital/furn-001.pdf",
      image_url: "https://example.com/sofa-chesterfield.jpg",
      attributes: {
        furniture_type: "Sofá",
        material: "Couro Legítimo",
        brand: "Chesterfield",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Esportes
    {
      lot_id: "test-lot-sports-1",
      source: "vip_leiloes",
      source_lot_ref: "vip-sport-001",
      asset_type: "sports",
      title: "Bicicleta Specialized S-Works Tarmac SL7",
      description: "Bike de estrada topo de linha, carbono",
      appraisal_value: 45000,
      minimum_bid: 27000,
      discount_pct: 40,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Moema",
      address: "Av. Ibirapuera, 1000",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://vipleiloes.com.br/edital/sport-001.pdf",
      image_url: "https://example.com/specialized-tarmac.jpg",
      attributes: {
        sports_type: "Bicicleta",
        brand: "Specialized",
        condition: "Novo",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Relógios
    {
      lot_id: "test-lot-watches-1",
      source: "superbid",
      source_lot_ref: "superbid-watch-001",
      asset_type: "watches",
      title: "Rolex Submariner Date 126610LN - Aço",
      description: "Relógio de mergulho icônico, caixa e pulseira aço",
      appraisal_value: 55000,
      minimum_bid: 38500,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Jardins",
      address: "Rua Bela Cintra, 500",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://superbid.net/edital/watch-001.pdf",
      image_url: "https://example.com/rolex-submariner.jpg",
      attributes: {
        brand: "Rolex",
        model: "Submariner Date",
        watch_type: "Mecânico",
        material: "Aço Inoxidável",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },

    // Outros
    {
      lot_id: "test-lot-other-1",
      source: "freitas",
      source_lot_ref: "freitas-other-001",
      asset_type: "other",
      title: "Adega Climatizada 46 Garrafas - Brastemp",
      description: "Adega dual zone para vinhos tintos e brancos",
      appraisal_value: 8500,
      minimum_bid: 5100,
      discount_pct: 40,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Morumbi",
      address: "Av. Giovanni Gronchi, 2000",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://freitasleiloes.com.br/edital/other-001.pdf",
      image_url: "https://example.com/adega-climatizada.jpg",
      attributes: {
        category: "Eletrodomésticos",
        brand: "Brastemp",
      },
      raw_payload: {},
      event_id: "test-event-id",
    },
  ];

  for (const lot of lots) {
    await prisma.lot.upsert({
      where: { source_source_lot_ref: { source: lot.source, source_lot_ref: lot.source_lot_ref } },
      update: lot,
      create: lot,
    });
    console.log(`✅ Lote criado: ${lot.title}`);
  }

  // Cria evento multi-imagem para teste de galeria
  await prisma.lot.upsert({
    where: { source_source_lot_ref: { source: "vip_leiloes", source_lot_ref: "vip-multi-001" } },
    update: {},
    create: {
      lot_id: "test-lot-multi-image",
      source: "vip_leiloes",
      source_lot_ref: "vip-multi-001",
      asset_type: "property",
      title: "Cobertura Duplex - Itaim Bibi, SP",
      description: "Cobertura de luxo com vista panorâmica",
      appraisal_value: 3500000,
      minimum_bid: 2450000,
      discount_pct: 30,
      state: "SP",
      city: "São Paulo",
      neighborhood: "Itaim Bibi",
      address: "Rua Joaquim Floriano, 100",
      auction_date: new Date("2025-12-15T10:00:00.000Z"),
      auction_modality: "online",
      edital_url: "https://vipleiloes.com.br/edital/multi-001.pdf",
      image_url: "https://example.com/cobertura-1.jpg",
      attributes: {
        property_type: "Cobertura",
        area_m2: 450,
        bedrooms: 4,
        parking_spaces: 4,
        allImages: [
          "https://example.com/cobertura-1.jpg",
          "https://example.com/cobertura-2.jpg",
          "https://example.com/cobertura-3.jpg",
        ],
      },
      raw_payload: {},
      event_id: "test-event-id",
    },
  });

  console.log("✅ Lote multi-imagem criado");

  console.log("🎉 Seed de teste concluído!");
}

main()
  .catch((e) => {
    console.error("❌ Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });