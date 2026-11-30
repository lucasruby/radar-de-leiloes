// @ts-nocheck
import "dotenv/config";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { chromium, Page, Browser } from "playwright";
import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

export interface ReceitaFederalConfig {
  maxPages: number;
  delayMs: number;
  categories?: string[]; // 'watches', 'jewelry', 'electronics', 'vehicles', etc.
  estado?: string;
  onlyActive?: boolean;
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
    lotRef?: string;
  }>;
}

interface ReceitaLot {
  edital: string;
  lote: string;
  descricao: string;
  valorAvaliacao: string;
  valorMinimo: string;
  dataLeilao: string;
  localLeilao: string;
  uf: string;
  categoria: string;
  imagemUrl?: string;
  detalhesUrl?: string;
}

const CATEGORY_MAP: Record<string, string> = {
  'watches': 'Relógios',
  'jewelry': 'Joias',
  'electronics': 'Eletrônicos',
  'vehicles': 'Veículos',
  'machinery': 'Máquinas e Equipamentos',
  'furniture': 'Móveis e Utensílios',
  'clothing': 'Roupas e Calçados',
  'other': 'Outros',
};

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'watches': ['relógio', 'relogio', 'rolex', 'omega', 'tag heuer', 'breitling', 'cartier', 'patek', 'iwc', 'hublot', 'panerai', 'audemars', 'jaeger', 'vacheron', 'breguet', 'blancpain', 'glashutte', 'longines', 'tissot', 'seiko', 'citizen', 'casio', 'garmin', 'suunto', 'polar', 'apple watch', 'smartwatch'],
  'jewelry': ['joia', 'joias', 'colar', 'brinco', 'anel', 'pulseira', 'pingente', 'corrente', 'ouro', 'prata', 'diamante', 'brilhante', 'esmeralda', 'rubi', 'safira', 'pérola', 'perola', 'ouro 18k', 'ouro 14k', 'ouro 10k', 'kilate', 'quilate', 'bracelete', 'tornozeleira', 'piercing', 'alfiler', 'broche'],
  'electronics': ['celular', 'smartphone', 'iphone', 'samsung', 'xiaomi', 'motorola', 'notebook', 'laptop', 'macbook', 'tablet', 'ipad', 'kindle', 'tv', 'televisor', 'smart tv', 'monitor', 'headphone', 'fone', 'caixa de som', 'speaker', 'drone', 'câmera', 'camera', 'gopro', 'playstation', 'xbox', 'nintendo', 'switch', 'console', 'videogame', 'hd', 'ssd', 'memória', 'memoria', 'ram', 'processador', 'placa de vídeo', 'placa de video', 'gpu', 'roteador', 'router', 'modem', 'impressora', 'scanner', 'projetor', 'projector', 'ar condicionado', 'geladeira', 'refrigerador', 'fogão', 'fogao', 'microondas', 'lavadora', 'secadora', 'aspirador', 'batedeira', 'liquidificador'],
};

async function categorizeItem(description: string): Promise<string> {
  const desc = description.toLowerCase();

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (desc.includes(keyword.toLowerCase())) {
        return category;
      }
    }
  }
  return 'other';
}

async function fetchReceitaFederalPage(page: Page, uf?: string, pageNum: number = 1): Promise<ReceitaLot[]> {
  // URLs mais específicas para leilões de mercadorias apreendidas (relógios, joias, eletrônicos)
  // Adicionado URLs alternativas e SIPAT
  const editalSearchUrls = [
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao/leiloes-de-mercadorias-apreendidas',
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao/editais-de-leilao-de-mercadorias-apreendidas',
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao',
    'https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao/leiloes-realizados',
    // URLs alternativas do portal SIPAT/e-CAC
    'https://cav.receita.fazenda.gov.br/ecac/leilao/lotes-publicos',
    'https://cav.receita.fazenda.gov.br/Sipat/Leilao/Publico',
    'https://www.receita.fazenda.gov.br/leilao/lotes-publicos',
  ];

  const lots: ReceitaLot[] = [];
  const processedUrls = new Set<string>();

  // Estratégia 1: Buscar PDFs de editais diretamente (mais efetivo para mercadorias apreendidas)
  for (const baseUrl of editalSearchUrls) {
    try {
      console.log(`  🔍 Acessando: ${baseUrl}`);
      // Usar waitUntil: 'domcontentloaded' em vez de 'networkidle' para evitar timeout
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });

      // Aguardar carregamento completo com delay extra
      await page.waitForLoadState('domcontentloaded');
      await new Promise(r => setTimeout(r, 3000));

      // Verificar se redirecionou para login
      const currentUrl = page.url();
      if (currentUrl.includes('login') || currentUrl.includes('autenticacao') || currentUrl.includes('sso')) {
        console.log(`    ⚠️ Redirecionou para login: ${currentUrl}`);
        continue;
      }

      // Procurar links para PDFs de editais diretamente
      const pdfLinks = await page.$$eval('a[href$=".pdf"], a[href*=".pdf"]', links =>
        links
          .filter(l => l instanceof HTMLAnchorElement)
          .map(l => l.href)
          .filter(h => h && !h.includes('javascript:') && !h.includes('#'))
      );

      console.log(`    Encontrados ${pdfLinks.length} links de PDF`);

      // Filtrar PDFs que parecem ser editais de leilão de mercadorias apreendidas
      const editalPdfs = pdfLinks
        .filter(h => !processedUrls.has(h))
        .filter(h => h.includes('edital') || h.includes('leilao') || h.includes('lote') || h.includes('mercadoria') || h.includes('apreend'))
        .slice(0, 15);

      editalPdfs.forEach(h => processedUrls.add(h));

      console.log(`    ${editalPdfs.length} PDFs de editais relevantes`);

      // Processar cada PDF de edital
      for (const pdfUrl of editalPdfs) {
        try {
          console.log(`    📄 Processando PDF edital: ${pdfUrl}`);
          const pdfLots = await parsePdfEdital(page, pdfUrl, uf);
          if (pdfLots.length > 0) {
            console.log(`      ✅ Extraídos ${pdfLots.length} lotes do PDF`);
            lots.push(...pdfLots);
          }
        } catch (e) {
          console.log(`      ❌ Erro ao processar PDF: ${e}`);
        }
        await new Promise(r => setTimeout(r, 1500));
      }

      // Também buscar links para páginas de edital (não PDF)
      const allLinks = await page.$$eval('a[href]', links =>
        links
          .filter(l => l instanceof HTMLAnchorElement)
          .map(l => l.href)
          .filter(h => h && !h.includes('javascript:') && !h.includes('#') && !h.includes('mailto:'))
      );

      const editalLinks = allLinks
        .filter(h => !processedUrls.has(h))
        .filter(h =>
          !h.includes('twitter.com') &&
          !h.includes('facebook.com') &&
          !h.includes('youtube.com') &&
          !h.includes('instagram.com') &&
          !h.includes('linkedin.com') &&
          !h.includes('flickr.com') &&
          (h.includes('edital') || h.includes('leilao') || h.includes('lote') || h.includes('preg') || h.includes('mercadoria') || h.includes('apreend'))
        )
        .slice(0, 10);

      editalLinks.forEach(h => processedUrls.add(h));

      console.log(`    ${editalLinks.length} links de páginas de edital`);

      for (const editalUrl of editalLinks) {
        try {
          console.log(`    📄 Processando página edital: ${editalUrl}`);
          const editalLots = await parseEditalPage(page, editalUrl, uf);
          if (editalLots.length > 0) {
            console.log(`      ✅ Extraídos ${editalLots.length} lotes`);
            lots.push(...editalLots);
          }
        } catch (e) {
          console.log(`      ❌ Erro ao processar edital: ${e}`);
        }
        await new Promise(r => setTimeout(r, 800));
      }

      if (lots.length > 0) {
        console.log(`    ✅ Total de lotes extraídos até agora: ${lots.length}`);
      }
    } catch (e) {
      console.log(`  Erro ao acessar ${baseUrl}: ${e}`);
      // Continuar para próxima URL mesmo com erro
    }
  }

  // Estratégia 2: Buscar via URLs conhecidas de editais recentes
  if (lots.length === 0) {
    try {
      console.log(`  🔍 Tentando URLs conhecidas de editais recentes...`);
      const strategy2ProcessedUrls = new Set<string>();

      // URLs base conhecidas onde editais costumam ser publicados
      const knownEditalPaths = [
        '/pt-br/assuntos/aduana-e-comercio-exterior/leilao/editais',
        '/pt-br/assuntos/aduana-e-comercio-exterior/leilao/editais-de-leilao',
        '/pt-br/acesso-a-informacao/licitacoes-e-contratos/editais',
      ];

      for (const path of knownEditalPaths) {
        const fullUrl = `https://www.gov.br/receitafederal${path}`;
        try {
          await page.goto(fullUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
          await new Promise(r => setTimeout(r, 2000));

          // Buscar links de editais (filtrar no Node.js, não no browser)
          const allLinks = await page.$$eval('a[href*="edital"], a[href*="leilao"]', links =>
            links
              .filter(l => l instanceof HTMLAnchorElement)
              .map(l => l.href)
              .filter(h => h && !h.includes('javascript:'))
          );

          const editalLinks = allLinks.filter(h => !strategy2ProcessedUrls.has(h));

          for (const editalUrl of editalLinks.slice(0, 10)) {
            strategy2ProcessedUrls.add(editalUrl);
            try {
              const editalLots = await parseEditalPage(page, editalUrl, uf);
              if (editalLots.length > 0) {
                lots.push(...editalLots);
              }
            } catch (e) {
              // Ignorar
            }
          }

          if (lots.length > 0) break;
        } catch (e) {
          console.log(`    Erro ao acessar ${fullUrl}: ${e}`);
        }
      }
    } catch (e) {
      console.log(`  Erro na estratégia URLs conhecidas: ${e}`);
    }
  }

  // Estratégia 3: Buscar via SIPAT/e-CAC (requer login, mas tentar página pública)
  if (lots.length === 0) {
    try {
      console.log(`  🔍 Tentando portal público de leilões SIPAT...`);
      const publicUrls = [
        'https://cav.receita.fazenda.gov.br/ecac/leilao/lotes-publicos',
        'https://cav.receita.fazenda.gov.br/Sipat/Leilao/Publico',
        'https://www.receita.fazenda.gov.br/leilao/lotes-publicos',
      ];

      for (const publicUrl of publicUrls) {
        try {
          await page.goto(publicUrl, { waitUntil: 'networkidle', timeout: 30000 });

          // Verificar se não redirecionou para login
          const currentUrl = page.url();
          if (currentUrl.includes('login') || currentUrl.includes('autenticacao')) {
            console.log(`    Redirecionou para login: ${currentUrl}`);
            continue;
          }

          // Tentar encontrar tabela de lotes
          const tableLots = await page.$$eval('table tbody tr, .lote-row, .item-leilao, tr[data-lote]', rows => {
            return rows.map(row => {
              const cells = row.querySelectorAll('td, th, .cell');
              const text = Array.from(cells).map(c => c.textContent?.trim() || '');
              return text;
            });
          });

          console.log(`    Encontradas ${tableLots.length} linhas na tabela pública`);

          for (const row of tableLots) {
            if (row.length >= 3) {
              const categoria = await categorizeItem(row.join(' '));
              lots.push({
                edital: row[0] || '',
                lote: row[1] || '',
                descricao: row[2] || '',
                valorAvaliacao: row[3] || '',
                valorMinimo: row[4] || '',
                dataLeilao: row[5] || '',
                localLeilao: row[6] || '',
                uf: row[7] || uf || '',
                categoria: categoria,
              });
            }
          }

          if (lots.length > 0) break;
        } catch (e) {
          console.log(`  Erro ao acessar portal público ${publicUrl}: ${e}`);
        }
      }
    } catch (e) {
      console.log(`  Erro na estratégia SIPAT público: ${e}`);
    }
  }

  return lots;
}

// Função para tentar extrair texto de PDF via página visual
async function parsePdfEdital(page: Page, pdfUrl: string, uf?: string): Promise<ReceitaLot[]> {
  const lots: ReceitaLot[] = [];

  try {
    // Tentar abrir PDF no navegador
    await page.goto(pdfUrl, { waitUntil: 'networkidle', timeout: 30000 });

    // Verificar se é visualizador de PDF ou download direto
    const pageText = await page.evaluate(() => document.body.innerText || '');

    if (pageText && pageText.length > 100) {
      // Tentar parsear o texto do PDF
      const lines = pageText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

      // Procurar padrões de lote
      let currentLote = '';
      let currentDescricao = '';
      let currentValor = '';

      for (const line of lines) {
        // Padrão: "Lote 1" ou "LOTE 001" ou "1 - Descrição"
        const loteMatch = line.match(/^LOTE?\s*(\d+)/i) || line.match(/^(\d{1,4})[\s\-\.]/) || line.match(/^Item\s*(\d+)/i);

        if (loteMatch) {
          // Salvar lote anterior se existir
          if (currentLote && currentDescricao) {
            const categoria = await categorizeItem(currentDescricao);
            const fullText = (currentDescricao + ' ' + currentValor).toLowerCase();
            const ufMatch = fullText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
            const itemUf = ufMatch ? ufMatch[1] : (uf || '');

            if (!uf || itemUf === uf) {
              lots.push({
                edital: pdfUrl.split('/').pop()?.replace('.pdf', '') || 'PDF',
                lote: currentLote,
                descricao: currentDescricao,
                valorAvaliacao: currentValor,
                valorMinimo: '',
                dataLeilao: '',
                localLeilao: '',
                uf: itemUf,
                categoria: categoria,
                detalhesUrl: pdfUrl,
              });
            }
          }

          currentLote = loteMatch[1];
          currentDescricao = line.substring(loteMatch[0].length).trim();
          currentValor = '';
        } else if (currentLote && (line.match(/R\$\s*[\d.,]+/) || line.match(/Valor|Avalia|M[íi]nimo|Lance/i))) {
          // Linha com valor
          currentValor = line;
          if (!currentDescricao.includes(line)) {
            currentDescricao += ' ' + line;
          }
        } else if (currentLote && currentDescricao.length < 200) {
          // Continuar descrição
          currentDescricao += ' ' + line;
        }
      }

      // Último lote
      if (currentLote && currentDescricao) {
        const categoria = await categorizeItem(currentDescricao);
        const fullText = (currentDescricao + ' ' + currentValor).toLowerCase();
        const ufMatch = fullText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
        const itemUf = ufMatch ? ufMatch[1] : (uf || '');

        if (!uf || itemUf === uf) {
          lots.push({
            edital: pdfUrl.split('/').pop()?.replace('.pdf', '') || 'PDF',
            lote: currentLote,
            descricao: currentDescricao,
            valorAvaliacao: currentValor,
            valorMinimo: '',
            dataLeilao: '',
            localLeilao: '',
            uf: itemUf,
            categoria: categoria,
            detalhesUrl: pdfUrl,
          });
        }
      }
    }
  } catch (e) {
    console.log(`    Erro ao processar PDF: ${e}`);
  }

  return lots;
}

async function parseEditalPage(page: Page, url: string, uf?: string): Promise<ReceitaLot[]> {
  const lots: ReceitaLot[] = [];

  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForLoadState('domcontentloaded');

    // Extrair número do edital da URL ou página
    const editalMatch = url.match(/edital[_-]?(\d+)/i) || url.match(/(\d{4,})/);
    const editalNum = editalMatch ? editalMatch[1] : 'DESCONHECIDO';

    // 1. Tentar encontrar tabelas com lotes (estrutura padrão)
    const tables = await page.$$('table');

    for (const table of tables) {
      const rows = await table.$$('tbody tr, tr');

      for (const row of rows) {
        const cells = await row.$$('td, th');
        const cellTexts = await Promise.all(cells.map(async c => (await c.textContent())?.trim() || ''));

        // Heurística: primeira coluna costuma ser número do lote
        if (cellTexts.length >= 3) {
          const loteNum = cellTexts[0];
          const descricao = cellTexts[1] || cellTexts[2];
          const valorAval = cellTexts[2] || cellTexts[3] || '';
          const valorMin = cellTexts[3] || cellTexts[4] || '';

          // Filtrar apenas se parecer um lote válido
          if (loteNum && descricao && descricao.length > 5) {
            const categoria = await categorizeItem(descricao);

            // Filtrar por UF se especificado
            const fullText = cellTexts.join(' ').toLowerCase();
            const ufMatch = fullText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
            const itemUf = ufMatch ? ufMatch[1] : (uf || '');

            if (!uf || itemUf === uf) {
              lots.push({
                edital: editalNum,
                lote: loteNum,
                descricao: descricao,
                valorAvaliacao: valorAval,
                valorMinimo: valorMin,
                dataLeilao: '',
                localLeilao: '',
                uf: itemUf,
                categoria: categoria,
                detalhesUrl: url,
              });
            }
          }
        }
      }
    }

    // 2. Procurar por listas não-tabulares (divs, lis, etc.)
    const listSelectors = [
      '.lote-item', '.item-leilao', '.leilao-lote',
      'li[class*="lote"]', 'div[class*="lote"]',
      '.card-lote', '.lote-card', '.item-card',
      'article[class*="lote"]', 'section[class*="lote"]',
    ];

    for (const selector of listSelectors) {
      const listItems = await page.$$eval(selector, items =>
        items.map(item => item.textContent?.trim() || '')
      ).catch(() => []);

      for (const itemText of listItems) {
        if (itemText.length > 20) {
          const categoria = await categorizeItem(itemText);
          lots.push({
            edital: editalNum,
            lote: '',
            descricao: itemText,
            valorAvaliacao: '',
            valorMinimo: '',
            dataLeilao: '',
            localLeilao: '',
            uf: uf || '',
            categoria: categoria,
            detalhesUrl: url,
          });
        }
      }
    }

    // 3. Extrair todo o texto da página e tentar parsear estruturalmente
    if (lots.length === 0) {
      const pageText = await page.evaluate(() => document.body.innerText || '');

      if (pageText && pageText.length > 200) {
        const lines = pageText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

        // Procurar padrões de lote no texto
        let currentLote = '';
        let currentDescricao = '';
        let currentValor = '';

        for (const line of lines) {
          // Padrões de lote: "Lote 1", "LOTE 001", "1 - Descrição", "Item 1"
          const loteMatch = line.match(/^LOTE?\s*(\d+)/i) ||
                           line.match(/^(\d{1,4})[\s\-\.\:]\s*(.+)/) ||
                           line.match(/^Item\s*(\d+)/i);

          if (loteMatch) {
            // Salvar lote anterior se existir
            if (currentLote && currentDescricao && currentDescricao.length > 5) {
              const categoria = await categorizeItem(currentDescricao);
              const fullText = (currentDescricao + ' ' + currentValor).toLowerCase();
              const ufMatch = fullText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
              const itemUf = ufMatch ? ufMatch[1] : (uf || '');

              if (!uf || itemUf === uf) {
                lots.push({
                  edital: editalNum,
                  lote: currentLote,
                  descricao: currentDescricao,
                  valorAvaliacao: currentValor,
                  valorMinimo: '',
                  dataLeilao: '',
                  localLeilao: '',
                  uf: itemUf,
                  categoria: categoria,
                  detalhesUrl: url,
                });
              }
            }

            currentLote = loteMatch[1];
            currentDescricao = loteMatch[2] ? loteMatch[2].trim() : line.substring(loteMatch[0].length).trim();
            currentValor = '';
          } else if (currentLote && (line.match(/R\$\s*[\d.,]+/) || line.match(/Valor|Avalia|M[íi]nimo|Lance|Preço/i))) {
            // Linha com valor
            currentValor = line;
            if (!currentDescricao.includes(line)) {
              currentDescricao += ' | ' + line;
            }
          } else if (currentLote && currentDescricao.length < 500) {
            // Continuar descrição
            currentDescricao += ' ' + line;
          }
        }

        // Último lote
        if (currentLote && currentDescricao && currentDescricao.length > 5) {
          const categoria = await categorizeItem(currentDescricao);
          const fullText = (currentDescricao + ' ' + currentValor).toLowerCase();
          const ufMatch = fullText.match(/\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/);
          const itemUf = ufMatch ? ufMatch[1] : (uf || '');

          if (!uf || itemUf === uf) {
            lots.push({
              edital: editalNum,
              lote: currentLote,
              descricao: currentDescricao,
              valorAvaliacao: currentValor,
              valorMinimo: '',
              dataLeilao: '',
              localLeilao: '',
              uf: itemUf,
              categoria: categoria,
              detalhesUrl: url,
            });
          }
        }
      }
    }

    // 4. Procurar imagens nos lotes
    if (lots.length > 0) {
      const images = await page.$$eval('img', imgs =>
        imgs.map(img => img.src).filter(src => src && !src.includes('data:') && src.includes('http'))
      );

      // Associar imagens aos lotes se possível (primeira imagem = primeiro lote, etc.)
      if (images.length > 0) {
        for (let i = 0; i < Math.min(lots.length, images.length); i++) {
          lots[i].imagemUrl = images[i];
        }
      }
    }

  } catch (e) {
    console.log(`    Erro ao parsear edital: ${e}`);
  }

  return lots;
}

function parseCurrency(value: string): number {
  if (!value) return 0;
  // Remover R$, pontos, vírgulas, espaços
  const cleaned = value.replace(/[R$\s.]/g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  // Tentar vários formatos
  const formats = [
    /(\d{2})\/(\d{2})\/(\d{4})/, // DD/MM/YYYY
    /(\d{4})-(\d{2})-(\d{2})/,   // YYYY-MM-DD
    /(\d{2})-(\d{2})-(\d{4})/,   // DD-MM-YYYY
  ];

  for (const fmt of formats) {
    const match = dateStr.match(fmt);
    if (match) {
      const [_, d1, d2, d3] = match;
      // Assumir DD/MM/YYYY ou YYYY-MM-DD
      if (d1.length === 4) {
        return new Date(`${d1}-${d2}-${d3}`);
      } else {
        return new Date(`${d3}-${d2}-${d1}`);
      }
    }
  }
  return null;
}

async function saveLot(lotData: any, imageHandler?: ImageHandler, page?: Page): Promise<boolean> {
  try {
    const existing = await db.lot.findUnique({
      where: {
        source_source_lot_ref: {
          source: lotData.source,
          source_lot_ref: lotData.source_lot_ref,
        }
      },
    });

    // Process image with ImageHandler if provided
    let processedImageUrl = lotData.image_url || null;
    let allImages: string[] = [];
    if (imageHandler && lotData.image_url) {
      console.log(`  🖼️  Processando imagem...`);
      const localPath = await imageHandler.processImage(lotData.image_url, page);
      if (localPath) {
        processedImageUrl = localPath;
        allImages = [localPath];
        console.log(`  ✅ Imagem baixada e cacheada`);
      }
    }

    // Merge processed image URL into lotData
    const lotDataWithImages = {
      ...lotData,
      image_url: processedImageUrl,
      attributes: { ...lotData.attributes, allImages },
    };

    if (existing) {
      await db.lot.update({
        where: {
          source_source_lot_ref: {
            source: lotData.source,
            source_lot_ref: lotData.source_lot_ref,
          }
        },
        data: {
          title: lotDataWithImages.title,
          description: lotDataWithImages.description,
          asset_type: lotDataWithImages.asset_type,
          state: lotDataWithImages.state,
          city: lotDataWithImages.city,
          appraisal_value: lotDataWithImages.appraisal_value,
          minimum_bid: lotDataWithImages.minimum_bid,
          discount_pct: lotDataWithImages.discount_pct,
          auction_date: lotDataWithImages.auction_date,
          auction_modality: lotDataWithImages.auction_modality,
          image_url: lotDataWithImages.image_url,
          attributes: lotDataWithImages.attributes,
          updated_at: new Date(),
        },
      });
      console.log(`  🔄 Atualizado: ${lotData.source_lot_ref} - ${lotData.title.substring(0, 60)}`);
    } else {
      await db.lot.create({
        data: lotDataWithImages,
      });
      console.log(`  ✅ Salvo: ${lotData.source_lot_ref} - ${lotData.title.substring(0, 60)}`);
    }
    return true;
  } catch (error) {
    console.error(`Erro ao salvar lote ${lotData.source_lot_ref}:`, error);
    return false;
  }
}

export async function runReceitaFederalScraper(config: ReceitaFederalConfig): Promise<ScraperResult> {
  const result: ScraperResult = {
    success: false,
    stats: { totalFound: 0, totalSaved: 0, totalErrors: 0 },
    errors: [],
  };

  let browser: Browser | null = null;

  try {
    console.log('🚀 Iniciando scraper Receita Federal...');
    console.log(`📄 Máximo de páginas: ${config.maxPages}`);
    if (config.estado) console.log(`🗺️  Estado: ${config.estado}`);
    if (config.categories) console.log(`📦 Categorias: ${config.categories.join(', ')}`);

    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
      ]
    });

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1920, height: 1080 },
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      geolocation: { latitude: -23.5505, longitude: -46.6333 },
      permissions: ['geolocation'],
      extraHTTPHeaders: {
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0',
      },
    });

    // Stealth: remover navigator.webdriver
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      // Mock chrome.runtime
      (window as any).chrome = { runtime: {} };
      // Mock permissions
      const originalQuery = window.navigator.permissions.query;
      window.navigator.permissions.query = (parameters: any) => (
        parameters.name === 'notifications' ?
          Promise.resolve({ state: Notification.permission }) :
          originalQuery(parameters)
      );
    });

    const page = await context.newPage();

    // Initialize ImageHandler for downloading and caching images
    const imageHandler = new ImageHandler({
      cacheDir: '.cache/images',
      maxSizeBytes: 10 * 1024 * 1024,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      parallelDownloads: 3,
      timeoutMs: 15000,
      optimize: { maxWidth: 1920, maxHeight: 1080, quality: 80, format: 'webp' },
    });

    // Buscar primeira página para testar
    console.log('\n🔍 Buscando leilões da Receita Federal...');
    const lots = await fetchReceitaFederalPage(page, config.estado, 1);

    if (lots.length === 0) {
      result.errors.push({
        step: 'fetch',
        message: 'Nenhum lote encontrado na Receita Federal',
      });
      return result;
    }

    console.log(`✅ Encontrados ${lots.length} lotes potenciais`);

    // Filtrar por categorias se especificado
    let filteredLots = lots;
    if (config.categories && config.categories.length > 0) {
      filteredLots = lots.filter(lot => config.categories!.includes(lot.categoria));
      console.log(`📦 Após filtro de categorias: ${filteredLots.length} lotes`);
    }

    result.stats.totalFound = filteredLots.length;

    // Processar cada lote
    for (const lot of filteredLots) {
      try {
        const appraisalValue = parseCurrency(lot.valorAvaliacao);
        const minimumBid = parseCurrency(lot.valorMinimo) || appraisalValue * 0.5; // Estimativa se não tiver
        const auctionDate = parseDate(lot.dataLeilao) || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        // Determinar asset_type baseado na categoria
        let assetType = 'other';
        switch (lot.categoria) {
          case 'watches': assetType = 'jewelry'; break;
          case 'jewelry': assetType = 'jewelry'; break;
          case 'electronics': assetType = 'electronics'; break;
          case 'vehicles': assetType = 'vehicle'; break;
          case 'machinery': assetType = 'machinery'; break;
        }

        const attrs: any = {
          sourceUrl: lot.detalhesUrl || '',
          edital: lot.edital,
          lote: lot.lote,
          categoria: lot.categoria,
          categoriaLabel: CATEGORY_MAP[lot.categoria] || lot.categoria,
          localLeilao: lot.localLeilao,
          uf: lot.uf,
          rawData: lot,
        };

        const lotData = {
          source: 'receita_federal',
          source_lot_ref: `RF-${lot.edital}-${lot.lote || Math.random().toString(36).substr(2, 9)}`,
          asset_type: assetType,
          title: `${CATEGORY_MAP[lot.categoria] || lot.categoria} - ${lot.descricao.substring(0, 100)}`,
          description: lot.descricao,
          state: lot.uf || '',
          city: '',
          appraisal_value: appraisalValue > 0 ? new Prisma.Decimal(appraisalValue) : null,
          minimum_bid: minimumBid > 0 ? new Prisma.Decimal(minimumBid) : null,
          discount_pct: appraisalValue > 0 && minimumBid > 0
            ? new Prisma.Decimal(Math.round(((appraisalValue - minimumBid) / appraisalValue) * 100))
            : null,
          auction_date: auctionDate,
          auction_modality: 'presencial_online',
          image_url: lot.imagemUrl || null,
          attributes: attrs,
          raw_payload: lot,
        };

        const saved = await saveLot(lotData, imageHandler, page);
        if (saved) {
          result.stats.totalSaved++;
        } else {
          result.stats.totalErrors++;
          result.errors.push({
            step: 'save',
            message: `Falha ao salvar lote ${lot.lote}`,
            lotRef: lot.lote,
          });
        }
      } catch (error) {
        result.stats.totalErrors++;
        result.errors.push({
          step: 'process',
          message: `Erro ao processar lote: ${error}`,
          lotRef: lot.lote,
        });
      }
    }

    result.success = result.stats.totalSaved > 0;

    console.log('\n✅ Scraping Receita Federal concluído!');
    console.log(`   Total encontrados: ${result.stats.totalFound}`);
    console.log(`   Lotes salvos: ${result.stats.totalSaved}`);
    console.log(`   Erros: ${result.stats.totalErrors}`);

  } catch (error) {
    console.error('💥 Erro fatal no scraper Receita Federal:', error);
    result.success = false;
    result.errors.push({
      step: 'fatal',
      message: String(error),
    });
  } finally {
    if (browser) {
      await browser.close();
    }
    await db.$disconnect();
  }

  return result;
}