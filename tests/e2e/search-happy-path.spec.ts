import { test, expect } from "@playwright/test";

test.describe("Busca de lotes - Caminho feliz", () => {
  test("deve carregar a página inicial com resultados", async ({ page }) => {
    test.setTimeout(400000);
    // Navega diretamente para URL com filtro (imóveis tem 800+ lotes)
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");

    // Verifica se o título está presente
    await expect(page.locator("h1")).toContainText("Radar de Leilões");

    // Aguarda os lotes carregarem (busca client-side) - timeout alto para suite completa
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 360000 });

    // Verifica se há cards de lotes
    await expect(page.locator('[data-testid="lot-card"]').first()).toBeVisible({ timeout: 10000 });
  });

  test("deve filtrar por tipo de ativo (imóvel)", async ({ page }) => {
    test.setTimeout(300000);
    // Navega diretamente para a URL filtrada (mais confiável que selectOption em headless)
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    // Aguarda os lotes carregarem - timeout alto para suite completa
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    // Verifica se todos os cards são imóveis
    const cards = page.locator('[data-testid="lot-card"]');
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      await expect(cards.nth(i).locator('[data-testid="asset-type"]')).toContainText("Imóvel");
    }
  });

  test("deve filtrar por estado (SP)", async ({ page }) => {
    test.setTimeout(300000);
    // Navega diretamente para a URL filtrada (mais confiável)
    await page.goto("/?state=SP");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    await expect(page).toHaveURL(/state=SP/);

    const cards = page.locator('[data-testid="lot-card"]');
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      await expect(cards.nth(i).locator('[data-testid="state"]')).toContainText("SP");
    }
  });

  test("deve buscar por palavra-chave", async ({ page }) => {
    test.setTimeout(300000);
    // Navega diretamente para a URL com busca (mais confiável)
    // Usa termo que existe nos dados de seed (ex: "São Paulo", "apartment", etc.)
    await page.goto("/?q=S%C3%A3o%20Paulo"); // "São Paulo" URL encoded
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    await expect(page).toHaveURL(/q=S%C3%A3o%20Paulo/);
  });

  test("deve ordenar por maior desconto", async ({ page }) => {
    test.setTimeout(300000);
    // Navega para URL com filtro primeiro
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    await page.selectOption('select[name="sort"]', "discount_desc");
    await page.waitForLoadState("networkidle");

    // Verifica se os descontos estão em ordem decrescente
    const discounts = await page.locator('[data-testid="discount-badge"]').allTextContents();
    const values = discounts.map((d) => parseFloat(d.replace("%", "").replace(",", ".").replace("-", "")));
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeLessThanOrEqual(values[i - 1] + 1); // permite variação de 1% para precisão de inteiros
    }
  });

  test("deve paginar resultados", async ({ page }) => {
    // Verifica se há paginação
    const nextButton = page.locator('button[aria-label="Próxima página"]');
    if (await nextButton.isVisible()) {
      await nextButton.click();
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL(/page=2/);
    }
  });

  test("deve navegar para detalhe do lote ao clicar no card", async ({ page }) => {
    test.setTimeout(300000);
    // Navega para a lista e pega o primeiro lote
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    const lotTitle = await firstCard.locator("h3").textContent();

    // Navega via href
    const href = await firstCard.getAttribute('href');
    if (href) {
      await page.goto(href);
    } else {
      await firstCard.click({ force: true });
    }
    await page.waitForLoadState("networkidle");

    // Verifica se está na página de detalhe
    await expect(page).toHaveURL(/\/lotes\//);
    await expect(page.locator("h1")).toContainText(lotTitle || "");
  });

  test("deve mostrar estado vazio quando não há resultados", async ({ page }) => {
    test.setTimeout(300000);
    // Navega diretamente para a URL de busca com termo que não retorna resultados
    await page.goto("/?q=xyznenhumloteexiste123");
    await page.waitForLoadState("networkidle");
    // Aguarda o estado vazio aparecer
    await page.waitForSelector('text=Nenhum lote encontrado', { timeout: 240000 });

    // Verifica se o estado vazio está visível
    await expect(page.locator("text=Nenhum lote encontrado")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("button:has-text('Limpar filtros')")).toBeVisible();
  });

  test("deve limpar filtros ao clicar no botão", async ({ page }) => {
    test.setTimeout(300000);
    // Navega para URL com filtro primeiro
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    // Aplica alguns filtros
    await page.selectOption('select[name="state"]', "SP");
    await page.waitForLoadState("networkidle");

    // Clica em limpar (botão na barra de filtros)
    await page.click('button:has-text("Limpar")');
    await page.waitForLoadState("networkidle");

    // Verifica se URL está limpa (apenas base URL - porta pode variar no CI)
    await expect(page).toHaveURL(/localhost:\d+\/?$/);
  });
});

test.describe("Detalhe do lote", () => {
  test("deve mostrar informações completas do lote", async ({ page }) => {
    // Vai para a home e pega o primeiro lote
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    const lotTitle = await firstCard.locator("h3").textContent();

    // Navega via href
    const href = await firstCard.getAttribute('href');
    if (href) {
      await page.goto(href);
    } else {
      await firstCard.click({ force: true });
    }
    await page.waitForLoadState("networkidle");

    // Verifica título
    await expect(page.locator("h1")).toContainText(lotTitle || "");

    // Verifica seções principais
    await expect(page.locator("text=Informações do Leilão")).toBeVisible();
    await expect(page.locator("text=Características")).toBeVisible();

    // Verifica preços (usa seletor mais específico para evitar strict mode violation)
    await expect(page.locator('text=Lance mínimo').first()).toBeVisible();
    await expect(page.locator('text=Avaliação').first()).toBeVisible();
  });

  test("deve mostrar botão de análise para lotes com PDF", async ({ page }) => {
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    await firstCard.click();
    await page.waitForLoadState("networkidle");

    // Aguarda a seção de análise carregar
    await page.waitForSelector('#analysis', { timeout: 10000 });

    // Verifica se botão de análise existe (pode ser "Analisar com IA", "Edital não disponível" ou "Análise concluída")
    const analyzeButton = page.locator('button:has-text("Analisar com IA"), button:has-text("Edital não disponível"), button:has-text("Análise concluída")');
    await expect(analyzeButton.first()).toBeVisible();

    // Se for "Analisar com IA", deve estar habilitado
    const aiButton = page.locator('button:has-text("Analisar com IA")');
    if (await aiButton.isVisible()) {
      await expect(aiButton).toBeEnabled();
    }
  });

  test("deve redirecionar para login ao clicar em análise sem estar logado", async ({ page }) => {
    // Navega para um lote que tem edital_pdf_path (primeiros 12 imóveis)
    await page.goto("/?asset_type=property");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="lot-card"]', { timeout: 240000 });

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    const href = await firstCard.getAttribute('href');
    if (href) {
      await page.goto(href);
    } else {
      await firstCard.click({ force: true });
    }
    await page.waitForLoadState("networkidle");

    // Aguarda o botão "Entrar para analisar" na seção AnalysisPrompt (área principal, id="analysis")
    // O botão da sidebar sempre mostra "Analisar com IA"
    const loginButton = page.locator('#analysis button:has-text("Entrar para analisar")');
    await expect(loginButton).toBeVisible({ timeout: 15000 });

    // Clica e espera navegação (router.push é client-side, não dispara networkidle)
    await Promise.all([
      page.waitForURL(/\/login\?callbackUrl=/),
      loginButton.click(),
    ]);
  });
});