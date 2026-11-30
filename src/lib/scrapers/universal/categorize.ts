/**
 * Categorização Universal de Itens de Leilão
 * Funções compartilhadas para categorizar e mapear tipos de ativos
 */

const CATEGORIA_KEYWORDS: Record<string, string[]> = {
  imoveis: [
    "imóvel", "imovel", "casa", "apartamento", "terreno", "prédio", "predio", "sala", "galpão", "galpao",
    "fazenda", "sítio", "sitio", "chácara", "chacara", "loteamento", "condomínio", "condominio",
    "cobertura", "flat", "loja", "ponto comercial", "box", "garagem", "vaga",
    "imóvel comercial", "imovel comercial", "prédio comercial", "predio comercial",
    "área", "area", "hectare", "alqueire"
  ],
  veiculos: [
    "veículo", "veiculo", "carro", "moto", "caminhão", "caminhao", "ônibus", "onibus",
    "utilitário", "utilitario", "pickup", "picape", "suv", "hatch", "sedan",
    "caminhonete", "trator", "empilhadeira", "máquina", "maquina", "equipamento",
    "implemento", "reboque", "semi-reboque", "carreta", "van", "furgão", "furgao",
    "micro-ônibus", "microonibus", "jet ski", "lancha", "barco", "iates", "iate",
    "motocicleta", "bicicleta elétrica", "bicicleta eletrica", "patinete",
    "quadriciclo", "utv", "atv"
  ],
  eletronicos: [
    "eletrônico", "eletronico", "celular", "smartphone", "iphone", "notebook", "laptop",
    "tablet", "tv", "televisor", "monitor", "computador", "pc", "placa de vídeo",
    "placa de video", "gpu", "processador", "memória", "memoria", "hd", "ssd",
    "console", "videogame", "playstation", "xbox", "nintendo", "drone", "câmera",
    "camera", "headphone", "fone", "caixa de som", "smartwatch", "relógio inteligente",
    "relogio inteligente", "fone de ouvido", "mouse", "teclado", "impressora",
    "scanner", "projetor", "router", "modem", "switch", "servidor", "workstation",
    "macbook", "ipad", "apple watch", "airpods", "galaxy watch", "galaxy buds",
    "kindle", "echo", "alexa", "google home"
  ],
  joias: [
    "joia", "joias", "relógio", "relogio", "rolex", "omega", "cartier", "tag heuer",
    "breitling", "patek", "audemars", "vacheron", "breguet", "blancpain", "glashutte",
    "longines", "tissot", "ouro", "prata", "diamante", "brilhante", "esmeralda",
    "rubi", "safira", "pérola", "perola", "colar", "brinco", "anel", "pulseira",
    "pingente", "corrente", "bracelete", "kilate", "quilate", "ouro 18k", "ouro 14k",
    "ouro 24k", "prata 925", "prata 950", "aliança", "alianca", "solitaire",
    "solitário", "solitario", "gargantilha", "tornozeleira", "piercing", "broche",
    "abotoadura", "cufflinks"
  ],
  relogios: [
    "relógio", "relogio", "rolex", "omega", "cartier", "tag heuer", "breitling",
    "patek", "audemars", "vacheron", "breguet", "blancpain", "glashutte",
    "longines", "tissot", "seiko", "citizen", "casio", "g-shock", "gshock",
    "smartwatch", "apple watch", "galaxy watch", "garmin", "suunto", "polar",
    "fossil", "michael kors", "armani", "hugo boss", "diesel", "tommy hilfiger",
    "calvin klein", "movado", "bulova", "hamilton", "tudor", "zenith", "jaeger",
    "lecoultre", "iwc", "panerai", "hublot", "richard mille", "audemars piguet",
    "patek philippe", "vacheron constantin", "breguet", "blancpain",
    "glashutte original", "a. lange", "lange sohne", "f.p. journe",
    "philippe dufour", "independent watchmaker", "relojoaria", "relogio de pulso",
    "relogio de bolso", "cronografo", "cronógrafo", "automatico", "automático",
    "mecânico", "mecanico", "quartzo", "solar", "kinetic", "spring drive",
    "tourbillon", "perpétuo", "perpetuo", "fases da lua", "calendário", "calendario",
    "gmt", "dual time", "world time", "alarm", "alarme", "repetição", "repeticao",
    "minute repeater", "sonnerie", "grande sonnerie", "petite sonnerie"
  ],
  moveis: [
    "móvel", "movel", "móveis", "moveis", "sofá", "sofa", "cama", "colchão", "colchao",
    "guarda-roupa", "guarda roupa", "armário", "armario", "mesa", "cadeira", "rack",
    "estante", "cômoda", "comoda", "criado-mudo", "criado mudo", "poltrona", "puff",
    "tapete", "cortina", "lustre", "abajur", "espelho", "quadro", "vaso", "decoração",
    "decoracao", "almofada", "edredom", "jogo de cama", "toalha", "cortina", "persiana",
    "cozinha", "fogão", "fogao", "geladeira", "freezer", "microondas", "lava-louças",
    "lava loucas", "máquina de lavar", "maquina de lavar", "secadora", "ar condicionado",
    "ar-condicionado", "ventilador", "aquecedor"
  ],
  esportes: [
    "haltere", "halteres", "anilha", "anilhas", "barra", "barras", "peso", "pesos",
    "academia", "musculação", "musculacao", "crossfit", "esteira", "bicicleta ergométrica",
    "bicicleta ergometrica", "elíptico", "eliptico", "remador", "aparelho de ginástica",
    "aparelho de ginastica", "kettlebell", "medicine ball", "bosu", "step",
    "colchonete", "luva de boxe", "saco de pancada", "ringue", "tatame", "kimono",
    "jiu jitsu", "jiu-jitsu", "judô", "judo", "karatê", "karate", "muay thai",
    "boxe", "mma", "futebol", "bola", "chuteira", "tenis", "tênis", "raquete",
    "skate", "patins", "patinete", "surf", "prancha", "stand up", "sup", "caiaque",
    "remo", "natação", "natacao", "oculos de natação", "oculos de natacao", "touca",
    "nadadeira", "snorkel", "mergulho", "cilindro", "regulador", "colete", "bcd"
  ],
};

/**
 * Categoriza um item baseado na descrição
 */
export function categorizeItem(description: string): string {
  const desc = description.toLowerCase();

  // Prioridade: categorias mais específicas primeiro
  const priorityOrder = ["relogios", "joias", "eletronicos", "veiculos", "imoveis", "esportes", "moveis"];

  for (const category of priorityOrder) {
    const keywords = CATEGORIA_KEYWORDS[category];
    if (keywords) {
      for (const keyword of keywords) {
        if (desc.includes(keyword.toLowerCase())) {
          return category;
        }
      }
    }
  }

  // Verificar categorias restantes
  for (const [category, keywords] of Object.entries(CATEGORIA_KEYWORDS)) {
    if (priorityOrder.includes(category)) continue;
    for (const keyword of keywords) {
      if (desc.includes(keyword.toLowerCase())) {
        return category;
      }
    }
  }

  return "outros";
}

/**
 * Mapeia categoria para asset_type do banco
 */
export function mapCategoryToAssetType(category: string): "property" | "vehicle" | "electronics" | "jewelry" | "watches" | "furniture" | "sports" | "other" {
  switch (category) {
    case "imoveis": return "property";
    case "veiculos": return "vehicle";
    case "eletronicos": return "electronics";
    case "joias": return "jewelry";
    case "relogios": return "watches";
    case "moveis": return "furniture";
    case "esportes": return "sports";
    default: return "other";
  }
}

/**
 * Parse de moeda para centavos
 */
export function parseCurrencyToCents(value: string | number | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "number") return Math.round(value * 100);
  const str = String(value).replace(/[R$\s.]/g, "").replace(",", ".");
  const num = parseFloat(str);
  return isNaN(num) ? undefined : Math.round(num * 100);
}

/**
 * Parse de moeda string para número (reais)
 */
export function parseCurrency(value: string): number {
  if (!value) return 0;
  const cleaned = value.replace(/[R$\s.]/g, "").replace(",", ".");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}