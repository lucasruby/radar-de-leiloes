import { test, expect } from "@playwright/test";

test.describe("Página de Evento (VIP-style)", () => {
  test.beforeEach(async ({ page }) => {
    // Navega para um evento de teste (precisa existir no banco)
    await page.goto("/eventos/test-event-id");
    await page.waitForLoadState("networkidle");
  });

  test("deve carregar página de evento com header", async ({ page }) => {
    // Verifica título do evento
    await expect(page.locator("h1")).toBeVisible();

    // Verifica badges de informação
    await expect(page.locator('[data-testid="event-badges"]')).toBeVisible();

    // Verifica informações de data e local
    await expect(page.locator("text=/\\d{2} de \\w+ de \\d{4}/")).toBeVisible();
  });

  test("deve mostrar estatísticas do evento", async ({ page }) => {
    // Verifica cards de estatísticas
    await expect(page.locator("text=Total de Lotes")).toBeVisible();
    await expect(page.locator("text=Maior Desconto")).toBeVisible();
    await expect(page.locator("text=Desconto Médio")).toBeVisible();
  });

  test("deve ter abas por tipo de ativo", async ({ page }) => {
    // Verifica se tabs estão presentes
    const tabsList = page.locator('[role="tablist"]');
    await expect(tabsList).toBeVisible();

    // Verifica abas específicas
    await expect(page.locator('[role="tab"]:has-text("Todos")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Imóveis")')).toBeVisible();
    await expect(page.locator('[role="tab"]:has-text("Veículos")')).toBeVisible();
  });

  test("deve filtrar lotes por tipo de ativo ao clicar na aba", async ({ page }) => {
    // Clica na aba de Veículos
    await page.click('[role="tab"]:has-text("Veículos")');
    await page.waitForLoadState("networkidle");

    // Verifica se URL foi atualizada
    await expect(page).toHaveURL(/activeTab=vehicle/);
  });

  test("deve buscar lotes dentro do evento", async ({ page }) => {
    // Preenche busca
    await page.fill('input[placeholder="Buscar lotes..."]', "carro");
    await page.keyboard.press("Enter");
    await page.waitForLoadState("networkidle");

    // Verifica se busca funcionou
    await expect(page.locator('[data-testid="lot-card"]').first()).toBeVisible();
  });

  test("deve ordenar lotes por desconto", async ({ page }) => {
    await page.selectOption('select[aria-label="Ordenar por"]', "discount");
    await page.waitForLoadState("networkidle");

    const discounts = await page.locator('[data-testid="discount-badge"]').allTextContents();
    const values = discounts.map((d) => parseFloat(d.replace("%", "").replace(",", ".")));
    for (let i = 1; i < values.length; i++) {
      expect(values[i]).toBeLessThanOrEqual(values[i - 1] + 0.1);
    }
  });

  test("deve alternar entre visualização grade e lista", async ({ page }) => {
    // Botão lista
    await page.click('button[aria-label="Visualização em lista"]');
    await expect(page.locator('[data-testid="lot-row"]').first()).toBeVisible();

    // Botão grade
    await page.click('button[aria-label="Visualização em grade"]');
    await expect(page.locator('[data-testid="lot-card"]').first()).toBeVisible();
  });

  test("deve navegar para detalhe do lote", async ({ page }) => {
    const firstCard = page.locator('[data-testid="lot-card"]').first();
    await firstCard.click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/lotes\//);
  });
});

test.describe("Galeria de Imagens", () => {
  test("deve abrir lightbox ao clicar na imagem principal", async ({ page }) => {
    await page.goto("/lotes/test-lot-id");
    await page.waitForLoadState("networkidle");

    // Clica na imagem principal
    await page.click('[data-testid="image-gallery-main"]');

    // Verifica se lightbox abriu
    await expect(page.locator('[data-testid="lightbox-image"]')).toBeVisible();
  });

  test("deve navegar entre imagens no lightbox com setas", async ({ page }) => {
    await page.goto("/lotes/test-lot-id");
    await page.waitForLoadState("networkidle");

    await page.click('[data-testid="image-gallery-main"]');
    await expect(page.locator('[data-testid="lightbox-image"]')).toBeVisible();

    // Seta direita
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('[data-testid="lightbox-image"]')).toBeVisible();

    // Seta esquerda
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator('[data-testid="lightbox-image"]')).toBeVisible();
  });

  test("deve fechar lightbox com Escape", async ({ page }) => {
    await page.goto("/lotes/test-lot-id");
    await page.waitForLoadState("networkidle");

    await page.click('[data-testid="image-gallery-main"]');
    await expect(page.locator('[data-testid="lightbox-image"]')).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.locator('[data-testid="lightbox-image"]')).not.toBeVisible();
  });

  test("deve mostrar thumbnails quando há múltiplas imagens", async ({ page }) => {
    await page.goto("/lotes/test-lot-id-multi-image");
    await page.waitForLoadState("networkidle");

    await expect(page.locator('[data-testid="image-gallery-thumbnails"]')).toBeVisible();
    await expect(page.locator('[data-testid="thumbnail-0"]')).toBeVisible();
  });
});

test.describe("Multi-categoria - Cards de todos os tipos de ativo", () => {
  const assetTypes = [
    { type: "property", label: "Imóvel", icon: "home" },
    { type: "vehicle", label: "Veículo", icon: "car" },
    { type: "electronics", label: "Eletrônicos", icon: "smartphone" },
    { type: "jewelry", label: "Joias", icon: "gem" },
    { type: "furniture", label: "Móveis", icon: "sofa" },
    { type: "sports", label: "Esportes", icon: "dumbbell" },
    { type: "watches", label: "Relógios", icon: "watch" },
    { type: "other", label: "Outros", icon: "package" },
  ];

  for (const asset of assetTypes) {
    test(`deve renderizar card de ${asset.label} com ícone e atributos corretos`, async ({ page }) => {
      await page.goto(`/?asset_type=${asset.type}`);
      await page.waitForLoadState("networkidle");

      // Verifica se há cards
      const cards = page.locator('[data-testid="lot-card"]');
      const count = await cards.count();

      if (count > 0) {
        // Verifica badge do tipo
        await expect(cards.first().locator('[data-testid="asset-type"]')).toContainText(asset.label);

        // Verifica atributos específicos do tipo
        const attributes = cards.first().locator('[data-testid="attributes"]');
        await expect(attributes).toBeVisible();
      }
    });
  }
});

test.describe("Segurança - Rate Limiting e Headers", () => {
  test("deve retornar 429 quando rate limit excedido", async ({ page }) => {
    // Faz múltiplas requisições rápidas para API
    const responses = [];
    for (let i = 0; i < 70; i++) {
      const response = await page.request.get("/api/lots");
      responses.push(response.status());
      if (response.status() === 429) break;
    }

    // Verifica se pelo menos uma retornou 429
    expect(responses).toContain(429);
  });

  test("deve ter headers de segurança nas respostas", async ({ page }) => {
    const response = await page.request.get("/");

    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
    expect(response.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(response.headers()["content-security-policy"]).toBeTruthy();
  });

  test("deve ter headers de rate limit nas APIs", async ({ page }) => {
    const response = await page.request.get("/api/lots");

    expect(response.headers()["x-ratelimit-limit"]).toBeTruthy();
    expect(response.headers()["x-ratelimit-remaining"]).toBeTruthy();
    expect(response.headers()["x-ratelimit-reset"]).toBeTruthy();
  });
});