import { test, expect } from "@playwright/test";

test.describe("Busca de lotes - Caminho feliz", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    // Aguarda a página carregar
    await page.waitForLoadState("networkidle");
  });

  test("deve carregar a página inicial com resultados", async ({ page }) => {
    // Verifica se o título está presente
    await expect(page.locator("h1")).toContainText("Radar de Leilões");

    // Verifica se há cards de lotes
    await expect(page.locator('[data-testid="lot-card"]').first()).toBeVisible({ timeout: 10000 });
  });

  test("deve filtrar por tipo de ativo (imóvel)", async ({ page }) => {
    // Seleciona imóveis no filtro
    await page.selectOption('select[name="asset_type"]', "property");
    await page.waitForLoadState("networkidle");

    // Verifica se a URL foi atualizada
    await expect(page).toHaveURL(/asset_type=property/);

    // Verifica se todos os cards são imóveis
    const cards = page.locator('[data-testid="lot-card"]');
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      await expect(cards.nth(i).locator('[data-testid="asset-type"]')).toContainText("Imóvel");
    }
  });

  test("deve filtrar por estado (SP)", async ({ page }) => {
    await page.selectOption('select[name="state"]', "SP");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/state=SP/);

    const cards = page.locator('[data-testid="lot-card"]');
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      await expect(cards.nth(i).locator('[data-testid="state"]')).toContainText("SP");
    }
  });

  test("deve buscar por palavra-chave", async ({ page }) => {
    await page.fill('input[placeholder*="Buscar"]', "apartamento");
    await page.keyboard.press("Enter");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/q=apartamento/);
  });

  test("deve ordenar por maior desconto", async ({ page }) => {
    await page.selectOption('select[name="sort"]', "discount_desc");
    await page.waitForLoadState("networkidle");

    // Verifica se os descontos estão em ordem decrescente
    const discounts = await page.locator('[data-testid="discount-badge"]').allTextContents();
    const values = discounts.map((d) => parseFloat(d.replace("%", "").replace(",", ".")));
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeLessThanOrEqual(values[i - 1] + 0.1); // permite pequena variação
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
    const firstCard = page.locator('[data-testid="lot-card"]').first();
    await firstCard.click();
    await page.waitForLoadState("networkidle");

    // Verifica se está na página de detalhe
    await expect(page).toHaveURL(/\/lotes\//);
    await expect(page.locator("h1")).toBeVisible();
  });

  test("deve mostrar estado vazio quando não há resultados", async ({ page }) => {
    // Busca por algo que não existe
    await page.fill('input[placeholder*="Buscar"]', 'xyznenhumloteexiste123');
    await page.keyboard.press("Enter");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("text=Nenhum lote encontrado")).toBeVisible();
    await expect(page.locator("button:has-text('Limpar filtros')")).toBeVisible();
  });

  test("deve limpar filtros ao clicar no botão", async ({ page }) => {
    // Aplica alguns filtros
    await page.selectOption('select[name="asset_type"]', "property");
    await page.selectOption('select[name="state"]', "SP");
    await page.waitForLoadState("networkidle");

    // Clica em limpar
    await page.click('button:has-text("Limpar")');
    await page.waitForLoadState("networkidle");

    // Verifica se URL está limpa (apenas base URL)
    await expect(page).toHaveURL(/localhost:3000\/?$/);
  });
});

test.describe("Detalhe do lote", () => {
  test("deve mostrar informações completas do lote", async ({ page }) => {
    // Vai para a home e pega o primeiro lote
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    const lotTitle = await firstCard.locator("h3").textContent();

    await firstCard.click();
    await page.waitForLoadState("networkidle");

    // Verifica título
    await expect(page.locator("h1")).toContainText(lotTitle || "");

    // Verifica seções principais
    await expect(page.locator("text=Informações do Leilão")).toBeVisible();
    await expect(page.locator("text=Características")).toBeVisible();

    // Verifica preços
    await expect(page.locator("text=Lance mínimo")).toBeVisible();
    await expect(page.locator("text=Avaliação")).toBeVisible();
  });

  test("deve mostrar botão de análise para lotes com PDF", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    await firstCard.click();
    await page.waitForLoadState("networkidle");

    // Verifica se botão de análise existe
    const analyzeButton = page.locator('button:has-text("Analisar com IA")');
    if (await analyzeButton.isVisible()) {
      await expect(analyzeButton).toBeEnabled();
    }
  });

  test("deve redirecionar para login ao clicar em análise sem estar logado", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const firstCard = page.locator('[data-testid="lot-card"]').first();
    await firstCard.click();
    await page.waitForLoadState("networkidle");

    const analyzeButton = page.locator('button:has-text("Analisar com IA")');
    if (await analyzeButton.isVisible()) {
      await analyzeButton.click();
      await page.waitForLoadState("networkidle");

      // Deve ir para login com callbackUrl
      await expect(page).toHaveURL(/\/login\?callbackUrl=/);
    }
  });
});