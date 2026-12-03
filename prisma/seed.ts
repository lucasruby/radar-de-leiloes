import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { hash } from "bcryptjs";
import "dotenv/config";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const db = new PrismaClient({ adapter });

// Gerador determinístico para seed reprodutível
class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed;
  }
  next(): number {
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[this.nextInt(0, arr.length - 1)];
  }
}

const rng = new SeededRandom(42); // Seed fixo para reprodutibilidade

// Dados base para imóveis (formato Caixa)
const PROPERTY_TYPES = ["apartment", "house", "land", "commercial"] as const;
const OCCUPANCY_STATUS = ["free", "occupied", "unknown"] as const;
const STATES = [
  { uf: "SP", cities: ["São Paulo", "Campinas", "Santos", "Ribeirão Preto", "São José dos Campos"] },
  { uf: "RJ", cities: ["Rio de Janeiro", "Niterói", "Petrópolis", "Volta Redonda"] },
  { uf: "MG", cities: ["Belo Horizonte", "Uberlândia", "Contagem", "Juiz de Fora"] },
  { uf: "RS", cities: ["Porto Alegre", "Caxias do Sul", "Pelotas", "Canoas"] },
  { uf: "PR", cities: ["Curitiba", "Londrina", "Maringá", "Ponta Grossa"] },
  { uf: "SC", cities: ["Florianópolis", "Joinville", "Blumenau", "São José"] },
  { uf: "BA", cities: ["Salvador", "Feira de Santana", "Vitória da Conquista"] },
  { uf: "GO", cities: ["Goiânia", "Aparecida de Goiânia", "Anápolis"] },
  { uf: "PE", cities: ["Recife", "Jaboatão dos Guararapes", "Olinda"] },
  { uf: "CE", cities: ["Fortaleza", "Caucaia", "Juazeiro do Norte"] },
] as const;

const NEIGHBORHOODS = [
  "Centro", "Jardins", "Vila Madalena", "Pinheiros", "Moema", "Itaim Bibi",
  "Copacabana", "Ipanema", "Leblon", "Barra da Tijuca", "Recreio",
  "Savassi", "Lourdes", "Funcionários", "Cidade Nova",
  "Moinhos de Vento", "Auxiliadora", "Petrópolis", "Tristeza",
  "Batel", "Água Verde", "Cabral", "Bigorrilho",
] as const;

const STREETS = [
  "Rua das Flores", "Av. Paulista", "Rua Augusta", "Alameda Santos",
  "Rua Oscar Freire", "Av. Faria Lima", "Rua Haddock Lobo",
  "Av. Atlântica", "Rua Barão da Torre", "Av. Vieira Souto",
  "Rua da Consolação", "Av. Brigadeiro Faria Lima", "Rua Teodoro Sampaio",
] as const;

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + rng.next() * (end.getTime() - start.getTime()));
}

function formatAddress(): string {
  const street = rng.pick(STREETS);
  const number = rng.nextInt(100, 9999);
  const complement = rng.next() > 0.7 ? `, apto ${rng.nextInt(1, 200)}` : "";
  return `${street}, ${number}${complement}`;
}

function generateProperty(rng: SeededRandom, index: number) {
  const stateData = rng.pick(STATES);
  const city = rng.pick(stateData.cities);
  const neighborhood = rng.pick(NEIGHBORHOODS);
  const propertyType = rng.pick(PROPERTY_TYPES);
  const occupancy = rng.pick(OCCUPANCY_STATUS);

  // Valores realistas baseados no tipo
  let baseAppraisal: number;
  let areaRange: [number, number];

  switch (propertyType) {
    case "apartment":
      baseAppraisal = rng.nextInt(200000, 800000);
      areaRange = [40, 150];
      break;
    case "house":
      baseAppraisal = rng.nextInt(300000, 1200000);
      areaRange = [80, 400];
      break;
    case "land":
      baseAppraisal = rng.nextInt(100000, 500000);
      areaRange = [200, 2000];
      break;
    case "commercial":
      baseAppraisal = rng.nextInt(400000, 2000000);
      areaRange = [50, 500];
      break;
  }

  const area = rng.nextInt(areaRange[0], areaRange[1]);
  const appraisalValue = Math.round(baseAppraisal / 1000) * 1000;
  const discountPct = rng.nextInt(10, 60);
  const minimumBid = Math.round(appraisalValue * (1 - discountPct / 100) / 100) * 100;

  const bedrooms = propertyType === "land" ? 0 : rng.nextInt(1, 5);
  const parkingSpaces = propertyType === "land" ? 0 : rng.nextInt(0, 3);

  const auctionDate = randomDate(new Date(), new Date(Date.now() + 180 * 24 * 60 * 60 * 1000));

  return {
    source: "caixa" as const,
    source_lot_ref: `CAIXA-${stateData.uf}-${String(index + 1).padStart(4, "0")}`,
    asset_type: "property" as const,
    title: `${propertyType.charAt(0).toUpperCase() + propertyType.slice(1)} em ${city}/${stateData.uf}`,
    description: `${propertyType} de ${area}m² no bairro ${neighborhood}, ${city}. ${occupancy === "free" ? "Imóvel desocupado." : occupancy === "occupied" ? "Imóvel ocupado - necessário ação de despejo." : "Situação de ocupação a verificar."}`,
    appraisal_value: appraisalValue,
    minimum_bid: minimumBid,
    discount_pct: discountPct,
    state: stateData.uf,
    city,
    neighborhood,
    address: formatAddress(),
    auction_date: auctionDate,
    auction_modality: rng.pick(["online", "presencial", "misto"] as const),
    edital_url: `https://venda-imoveis.caixa.gov.br/lote/${index + 1}`,
    edital_pdf_path: index < 12 ? "/editais/exemplo-caixa.pdf" : undefined, // Primeiros 12 têm PDF
    image_url: undefined,
    attributes: {
      area_m2: area,
      bedrooms,
      parking_spaces: parkingSpaces,
      property_type: propertyType,
      occupancy_status: occupancy,
    },
    raw_payload: {
      matricula: `MAT-${rng.nextInt(10000, 99999)}`,
      modalidade: "Leilão Eletrônico",
      orgao: "Caixa Econômica Federal",
    },
  };
}

// Dados base para veículos (formato DETRAN)
const VEHICLE_BRANDS = [
  { brand: "Fiat", models: ["Argo", "Mobi", "Cronos", "Strada", "Toro"] },
  { brand: "Volkswagen", models: ["Gol", "Polo", "Virtus", "T-Cross", "Nivus"] },
  { brand: "Chevrolet", models: ["Onix", "Onix Plus", "Tracker", "Spin", "S10"] },
  { brand: "Hyundai", models: ["HB20", "HB20S", "Creta", "Tucson"] },
  { brand: "Toyota", models: ["Corolla", "Corolla Cross", "Yaris", "Hilux", "Etios"] },
  { brand: "Ford", models: ["Ka", "Ka+", "EcoSport", "Ranger", "Territory"] },
  { brand: "Renault", models: ["Kwid", "Sandero", "Logan", "Duster", "Oroch"] },
  { brand: "Honda", models: ["City", "Civic", "HR-V", "WR-V", "Fit"] },
] as const;

const VEHICLE_CONDITIONS = ["good", "fair", "poor", "unknown"] as const;

function generateVehicle(rng: SeededRandom, index: number) {
  const stateData = rng.pick(STATES);
  const city = rng.pick(stateData.cities);
  const brandData = rng.pick(VEHICLE_BRANDS);
  const model = rng.pick(brandData.models);
  const year = rng.nextInt(2015, 2023);
  const condition = rng.pick(VEHICLE_CONDITIONS);
  const mileage = rng.nextInt(10000, 150000);
  const plateEnding = rng.nextInt(0, 9).toString();

  // Valor baseado na marca/ano/condição
  let baseValue: number;
  switch (brandData.brand) {
    case "Toyota":
    case "Honda":
      baseValue = rng.nextInt(80000, 200000);
      break;
    case "Volkswagen":
    case "Chevrolet":
    case "Ford":
    case "Hyundai":
      baseValue = rng.nextInt(50000, 150000);
      break;
    default:
      baseValue = rng.nextInt(30000, 100000);
  }

  // Ajuste por ano e condição
  const yearFactor = 1 - (2024 - year) * 0.08;
  const conditionFactor = condition === "good" ? 1.0 : condition === "fair" ? 0.8 : condition === "poor" ? 0.6 : 0.7;
  const appraisalValue = Math.round(baseValue * yearFactor * conditionFactor / 1000) * 1000;

  const discountPct = rng.nextInt(15, 50);
  const minimumBid = Math.round(appraisalValue * (1 - discountPct / 100) / 100) * 100;

  const auctionDate = randomDate(new Date(), new Date(Date.now() + 120 * 24 * 60 * 60 * 1000));

  return {
    source: "detran" as const,
    source_lot_ref: `DETRAN-${stateData.uf}-${String(index + 1).padStart(4, "0")}`,
    asset_type: "vehicle" as const,
    title: `${brandData.brand} ${model} ${year} - ${city}/${stateData.uf}`,
    description: `${brandData.brand} ${model} ${year}, ${mileage.toLocaleString("pt-BR")} km, condição ${condition}. Placa final ${plateEnding}.`,
    appraisal_value: appraisalValue,
    minimum_bid: minimumBid,
    discount_pct: discountPct,
    state: stateData.uf,
    city,
    neighborhood: null,
    address: null,
    auction_date: auctionDate,
    auction_modality: rng.pick(["online", "presencial"] as const),
    edital_url: `https://www.detran.${stateData.uf.toLowerCase()}.gov.br/leilao/${index + 1}`,
    edital_pdf_path: undefined,
    image_url: undefined,
    attributes: {
      brand: brandData.brand,
      model,
      year,
      mileage,
      plate_ending: plateEnding,
      condition,
    },
    raw_payload: {
      renavam: `${rng.nextInt(100000000, 999999999)}`,
      chassi: `9BW${rng.nextInt(10000000, 99999999)}`,
      orgao: `DETRAN ${stateData.uf}`,
    },
  };
}

async function main() {
  console.log("🌱 Iniciando seed do banco de dados...");

  // Limpa dados existentes (idempotência via upsert)
  await db.usageEvent.deleteMany();
  await db.editalAnalysis.deleteMany();
  await db.lot.deleteMany();
  await db.userPreference.deleteMany();
  await db.user.deleteMany();

  // Cria usuário demo
  const passwordHash = await hash("demo123456", 12);
  const demoUser = await db.user.upsert({
    where: { email: "demo@radarleiloes.com" },
    update: {},
    create: {
      email: "demo@radarleiloes.com",
      password_hash: passwordHash,
      name: "Usuário Demo",
    },
  });

  await db.userPreference.upsert({
    where: { user_id: demoUser.user_id },
    update: {},
    create: {
      user_id: demoUser.user_id,
      asset_type: null,
      states: ["SP", "RJ", "MG"],
      min_price: 50000,
      max_price: 500000,
    },
  });

  console.log("👤 Usuário demo criado:", demoUser.email);

  // Gera imóveis (30-35)
  const propertyCount = 32;
  console.log(`🏠 Gerando ${propertyCount} imóveis...`);

  for (let i = 0; i < propertyCount; i++) {
    const data = generateProperty(rng, i);
    await db.lot.upsert({
      where: { source_source_lot_ref: { source: data.source, source_lot_ref: data.source_lot_ref } },
      update: data,
      create: data,
    });
  }

  // Gera veículos (5-8)
  const vehicleCount = 7;
  console.log(`🚗 Gerando ${vehicleCount} veículos...`);

  for (let i = 0; i < vehicleCount; i++) {
    const data = generateVehicle(rng, i);
    await db.lot.upsert({
      where: { source_source_lot_ref: { source: data.source, source_lot_ref: data.source_lot_ref } },
      update: data,
      create: data,
    });
  }

  // Cria evento de teste para E2E tests (com ID fixo para testes)
  // Pega lotes de ambos os tipos (property e vehicle)
  const somePropertyLots = await db.lot.findMany({ where: { asset_type: "property" }, take: 7 });
  const someVehicleLots = await db.lot.findMany({ where: { asset_type: "vehicle" }, take: 3 });
  const someLots = [...somePropertyLots, ...someVehicleLots];

  const testEventId = "test-event-id-e2e-tests"; // ID fixo para E2E tests
  const testEvent = await db.event.upsert({
    where: { event_id: testEventId },
    update: {},
    create: {
      event_id: testEventId,
      source: "vip-leiloes",
      source_event_ref: "test-event-1",
      title: "Leilão VIP Teste - São Paulo",
      description: "Evento de teste para E2E",
      image_url: null,
      event_date: new Date("2025-12-15T10:00:00"),
      event_type: "judicial",
      modality: "online",
      location_city: "São Paulo",
      location_state: "SP",
      location_venue: "Online",
      organizer: "VIP Leilões",
      organizer_logo: null,
      status: "active",
      total_lots: someLots.length,
      source_url: "https://vipleiloes.com.br/leilao/test-event-1",
      attributes: {},
    },
  });

  // Conecta os lotes ao evento (atualiza event_id nos lotes)
  if (someLots.length > 0) {
    await db.lot.updateMany({
      where: { lot_id: { in: someLots.map(l => l.lot_id) } },
      data: { event_id: testEventId },
    });
  }

  console.log("🎪 Evento de teste criado:", testEvent.event_id);

  // Estatísticas
  const totalLots = await db.lot.count();
  const propertyLots = await db.lot.count({ where: { asset_type: "property" } });
  const vehicleLots = await db.lot.count({ where: { asset_type: "vehicle" } });
  const states = await db.lot.groupBy({ by: ["state"], _count: true });

  console.log("✅ Seed concluído!");
  console.log(`   Total de lotes: ${totalLots}`);
  console.log(`   Imóveis: ${propertyLots}`);
  console.log(`   Veículos: ${vehicleLots}`);
  console.log(`   Estados: ${states.length}`);
  console.log(`   Usuário demo: demo@radarleiloes.com / demo123456`);
  console.log(`   Evento de teste: ${testEvent.event_id}`);
}

main()
  .catch((e) => {
    console.error("❌ Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });