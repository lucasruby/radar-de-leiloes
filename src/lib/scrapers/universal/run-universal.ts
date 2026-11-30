/**
 * Universal Scraper - Entry Point
 * Script principal para rodar qualquer scraper configurado
 */

import { runUniversalScraper } from "./engine";
import { loadSiteConfig, listAvailableSites, saveSiteTemplate } from "./config";
import { UniversalScraperEngine } from "./engine";

interface CLIOptions {
  site: string;
  maxEvents?: number;
  maxLotsPerEvent?: number;
  state?: string;
  categories?: string[];
  onlyActive?: boolean;
  headless?: boolean;
  persist?: boolean;
  eventUrls?: string[];
  createTemplate?: boolean;
  listSites?: boolean;
}

function parseArgs(): CLIOptions {
  const args = process.argv.slice(2);
  const options: CLIOptions = { site: "" };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case "--site":
      case "-s":
        options.site = args[++i];
        break;
      case "--max-events":
        options.maxEvents = parseInt(args[++i]);
        break;
      case "--max-lots":
        options.maxLotsPerEvent = parseInt(args[++i]);
        break;
      case "--state":
        options.state = args[++i];
        break;
      case "--categories":
        options.categories = args[++i].split(",");
        break;
      case "--only-active":
        options.onlyActive = true;
        break;
      case "--no-headless":
        options.headless = false;
        break;
      case "--no-persist":
        options.persist = false;
        break;
      case "--urls":
        options.eventUrls = args[++i].split(",");
        break;
      case "--create-template":
        options.createTemplate = true;
        options.site = args[++i];
        break;
      case "--list":
      case "-l":
        options.listSites = true;
        break;
      case "--help":
      case "-h":
        printHelp();
        process.exit(0);
    }
  }

  return options;
}

function printHelp(): void {
  console.log(`
Universal Scraper - Scraper genérico para leilões

Uso:
  npx tsx src/lib/scrapers/universal/run-universal.ts --site <site_id> [opções]

Opções:
  -s, --site <id>           ID do site (arquivo em sites/<id>.json)
  --max-events <n>          Máximo de eventos para processar (padrão: 50)
  --max-lots <n>            Máximo de lotes por evento (padrão: 100)
  --state <UF>              Filtrar por estado (ex: SP, RJ)
  --categories <list>       Categorias separadas por vírgula
  --only-active             Apenas eventos ativos (padrão: true)
  --no-headless             Roda browser visível
  --no-persist              Não salva no banco de dados
  --urls <urls>             URLs específicas de eventos (separadas por vírgula)
  --create-template <id>    Cria template de config para novo site
  -l, --list                Lista sites disponíveis
  -h, --help                Mostra esta ajuda

Exemplos:
  # Roda VIP Leilões (config existente)
  npx tsx src/lib/scrapers/universal/run-universal.ts --site vip-leiloes

  # Roda com filtro SP, apenas imóveis, max 10 eventos
  npx tsx src/lib/scrapers/universal/run-universal.ts --site vip-leiloes --state SP --categories imoveis --max-events 10

  # Cria template para novo site
  npx tsx src/lib/scrapers/universal/run-universal.ts --create-template novo-site

  # Lista sites configurados
  npx tsx src/lib/scrapers/universal/run-universal.ts --list
`);
}

async function main(): Promise<void> {
  const options = parseArgs();

  // Lista sites
  if (options.listSites) {
    const sites = listAvailableSites();
    console.log("\nSites disponíveis:");
    for (const site of sites) {
      try {
        const config = loadSiteConfig(site);
        console.log(`  - ${site}: ${config.name} (${config.baseUrl})`);
      } catch {
        console.log(`  - ${site}: (erro ao carregar)`);
      }
    }
    console.log("");
    process.exit(0);
  }

  // Cria template
  if (options.createTemplate && options.site) {
    const path = saveSiteTemplate(options.site);
    console.log(`\nTemplate criado em: ${path}`);
    console.log("Edite o arquivo JSON para configurar o site.\n");
    process.exit(0);
  }

  // Valida site
  if (!options.site) {
    console.error("Erro: --site é obrigatório (use --list para ver disponíveis)");
    process.exit(1);
  }

  // Carrega config para validar
  try {
    loadSiteConfig(options.site);
  } catch (error) {
    console.error(`Erro ao carregar config do site "${options.site}":`, error);
    process.exit(1);
  }

  // Executa
  console.log(`\n🚀 Iniciando scraper universal: ${options.site}`);
  console.log(`⚙️  Opções:`, JSON.stringify(options, null, 2));

  const startTime = Date.now();

  try {
    const result = await runUniversalScraper(options.site, {
      maxEvents: options.maxEvents,
      maxLotsPerEvent: options.maxLotsPerEvent,
      state: options.state,
      categories: options.categories,
      onlyActive: options.onlyActive,
      headless: options.headless,
      persist: options.persist,
      eventUrls: options.eventUrls,
      onProgress: (progress) => {
        const bar = "█".repeat(Math.round((progress.current / Math.max(progress.total, 1)) * 20));
        const empty = "░".repeat(20 - bar.length);
        console.log(`  [${bar}${empty}] ${progress.current}/${progress.total} - ${progress.message}`);
      },
    });

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log("\n✅ Scraping concluído!");
    console.log(`   Duração: ${duration}s`);
    console.log(`   Eventos: ${result.stats.eventsFound} encontrados, ${result.stats.eventsSaved} salvos`);
    console.log(`   Lotes: ${result.stats.lotsFound} encontrados, ${result.stats.lotsSaved} salvos`);
    console.log(`   Erros: ${result.stats.errors}`);

    if (result.errors.length > 0) {
      console.log("\n⚠️  Erros:");
      for (const error of result.errors.slice(0, 10)) {
        console.log(`   [${error.step}] ${error.message}${error.url ? ` (${error.url})` : ""}`);
      }
      if (result.errors.length > 10) {
        console.log(`   ... e mais ${result.errors.length - 10} erros`);
      }
    }

    process.exit(result.stats.errors > 0 ? 1 : 0);
  } catch (error) {
    console.error("\n💥 Erro fatal:", error);
    process.exit(1);
  }
}

// Executa se chamado diretamente
if (require.main === module) {
  main().catch((e) => {
    console.error("Erro não tratado:", e);
    process.exit(1);
  });
}

export { runUniversalScraper, UniversalScraperEngine };
export type { CLIOptions };