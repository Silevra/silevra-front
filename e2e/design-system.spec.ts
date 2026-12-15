import { test, expect } from "@playwright/test";

for (const viewport of [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`design system: navegação, filtros e temas em ${viewport.name}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/", { waitUntil: "commit" });
    await page.getByLabel("E-mail profissional").fill("admin@silevra.demo");
    await page
      .getByLabel("Senha", { exact: true })
      .fill(process.env.DEMO_PASSWORD ?? "Silevra-demo-2026!");
    await page.getByRole("button", { name: "Entrar no workspace" }).click();
    await expect(
      page.getByRole("heading", { name: "Visão geral" }),
    ).toBeVisible();
    const overflow = async () =>
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);
    const screenshot = async (name: string) => {
      await expect(page.locator(".attention-panel .loading")).toHaveCount(0);
      await page.evaluate(() => window.scrollTo(0, 0));
      await overflow();
      await page.screenshot({
        path: info.outputPath(`${name}.png`),
        fullPage: true,
      });
    };
    async function navigate(name: string) {
      if (name === "Minha fila" || name === "Configurações") {
        await page.getByLabel("Menu da conta").click();
        await page.locator(".service-account-links").getByRole("button", { name, exact: true }).click();
        return;
      }
      if (viewport.name === "mobile")
        await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page
        .locator(".service-nav")
        .getByRole("button", { name, exact: true })
        .click();
    }
    await expect(page.locator(".metrics .sv-kpi")).toHaveCount(4);
    await expect(page.locator(".metrics .sv-kpi").first()).toContainText(
      "serviço",
    );
    await screenshot("visao-geral-claro");
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--brand")
          .trim(),
      ),
    ).toBe("#e7bd52");
    await page.getByRole("button", { name: "Ativar tema escuro" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await screenshot("visao-geral-escuro");
    if (viewport.name === "desktop") {
      const bell = page.locator(".pending-menu summary");
      await bell.click();
      const queue = page.getByRole("region", { name: "Minha próxima ação" });
      await expect(queue.locator(".pending-notice-item").first()).toBeVisible();
      await expect.poll(() => queue.evaluate((panel) => {
        const content = document.querySelector(".overview-work")?.getBoundingClientRect();
        const menu = panel.getBoundingClientRect();
        if (!content) return false;
        const left = Math.max(content.left, menu.left);
        const right = Math.min(content.right, menu.right);
        const top = Math.max(content.top, menu.top);
        const bottom = Math.min(content.bottom, menu.bottom);
        return right > left && bottom > top &&
          panel.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
      })).toBe(true);
      await queue.evaluate((panel) => { panel.scrollTop = panel.scrollHeight; });
      await bell.press("Escape");
      await expect(queue).toBeHidden();
    }
    await page.reload({ waitUntil: "commit" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: "Ativar tema claro" }).click();
    await page
      .locator(".metrics .sv-kpi")
      .filter({ hasText: "Em conferência" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Conferência." }),
    ).toBeVisible();
    await expect(page.locator(".services-panel .loading")).toHaveCount(0);
    await screenshot("servicos");
    await page.keyboard.press("/");
    await expect(page.getByLabel("Buscar serviços")).toBeFocused();
    await navigate("Aprovações");
    await expect(
      page.locator(".service-table .sv-badge")
        .filter({ hasText: /Aguardando aceite|Correção solicitada/ }).first(),
    ).toBeVisible();
    await expect(
      page.locator(".service-table .sv-badge").filter({ hasText: "Em conferência" }),
    ).toHaveCount(0);
    await navigate("Clientes");
    await expect(page.locator(".client-card").first()).toBeVisible();
    await screenshot("clientes-grade");
    await page.getByLabel("Buscar clientes").fill("Loja Atlantico");
    await expect(page.locator(".client-card")).toHaveCount(1);
    await expect(page.locator(".client-card")).toContainText("E-mail");
    await page.getByLabel("Situação", { exact: true }).selectOption("inativos");
    await expect(page.locator(".client-card")).toHaveCount(0);
    await page.getByLabel("Situação", { exact: true }).selectOption("ativos");
    await expect(page.locator(".client-card")).toHaveCount(1);
    await expect(page.locator(".client-totals")).toContainText("Faturado");
    await screenshot("clientes");
    await navigate("Faturamento");
    await expect(
      page.getByRole("complementary", { name: "Etapas do financeiro" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: /^Pronto para faturar/ })
      .click();
    await expect(
      page.getByRole("button", { name: /^Pronto para faturar/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Serviços liberados, aguardando o registro da nota.")).toBeVisible();
    await screenshot("financeiro");
    await navigate("Configurações");
    await expect(
      page.getByRole("navigation", { name: "Seções das configurações" }),
    ).toBeVisible();
    await expect(page.getByLabel("Nome da empresa")).toBeVisible();
    await screenshot("configuracoes");
    await page.getByRole("button", { name: "Ativar tema escuro" }).click();
    await expect(page.getByLabel("Validade dos links de revisão (dias)")).toHaveAccessibleDescription(/1 a 90 dias/);
    await expect(page.getByRole("button", { name: "Empresa", exact: true })).toHaveAttribute("aria-current", "true");
    await screenshot("configuracoes-escuro");
    await page.getByRole("button", { name: "Equipe", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Equipe", exact: true })).toBeVisible();
    await expect(page.getByLabel("Nome da empresa")).toHaveCount(0);
    await page.getByLabel("Buscar pessoa").fill("pessoa inexistente");
    await expect(page.getByText("Nenhuma pessoa encontrada.")).toBeVisible();
    await page.getByLabel("Buscar pessoa").clear();
    await expect(page.getByRole("heading", { name: "Papéis e permissões" })).toBeVisible();
    await screenshot("configuracoes-equipe");
    await page.getByRole("button", { name: "Sua conta", exact: true }).click();
    await expect(page.getByLabel("Cargo")).toBeVisible();
    await page.getByLabel("Foto de perfil").setInputFiles({
      name: "foto-teste.png",
      mimeType: "image/png",
      buffer: await page.screenshot(),
    });
    await expect(page.locator("#minha-conta .settings-avatar img")).toBeVisible();
    await page.getByRole("button", { name: "Remover foto" }).click();
    await expect(page.locator("#minha-conta .settings-avatar img")).toHaveCount(0);
    await screenshot("configuracoes-conta");
    await page.getByRole("button", { name: "Assinatura", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Cobrança", exact: true })).toBeVisible();
    await screenshot("configuracoes-assinatura");
    await navigate("Minha fila");
    await expect(page.getByRole("heading", { name: "Minha fila", exact: true })).toBeVisible();
    const categories = page.getByRole("navigation", { name: "Categorias da fila" });
    await categories.getByRole("button", { name: /Ações financeiras/ }).click();
    await expect(page.getByRole("region", { name: "Ações financeiras", exact: true })).toBeVisible();
    await categories.getByRole("button", { name: /Pendências/ }).click();
    await page.getByLabel("Filtrar por prazo").selectOption("overdue");
    await expect(page.getByLabel("Filtrar por prazo")).toHaveValue("overdue");
    await page.getByLabel("Filtrar por prazo").selectOption("");
    await page.getByLabel("Ordenar fila").selectOption("recencia");
    await screenshot("minha-fila");
    await navigate("Relatórios");
    await expect(page.getByRole("heading", { name: "Relatórios." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Liberação para faturar" })).toBeVisible();
    const monthlyHistory = page.getByRole("region", { name: "Histórico por mês de execução" });
    const firstMonth = monthlyHistory.getByRole("listitem").first();
    await expect(firstMonth.getByText("Executados", { exact: true })).toBeVisible();
    await expect(firstMonth.getByText("Com liberação", { exact: true })).toBeVisible();
    await expect(firstMonth.getByText("Média até liberar", { exact: true })).toBeVisible();
    await screenshot("relatorios");
    await page.getByLabel("Execução a partir de").fill("1900-01-01");
    await page.getByLabel("Execução até").fill("1900-01-31");
    await page.getByRole("button", { name: "Aplicar período" }).click();
    await expect(page.getByText("Nenhum serviço ativo no período selecionado.")).toBeVisible();
    await expect(
      page.getByRole("form", { name: "Período de execução" })
        .getByText("01/01/1900 a 31/01/1900", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Mês atual" }).click();
    await expect(page.getByRole("heading", { name: "Liberação para faturar" })).toBeVisible();
    await page.goto("/#minha-conta");
    await page.reload({ waitUntil: "commit" });
    await expect(page.getByRole("heading", { name: "Sua conta", exact: true })).toBeVisible();
    await navigate("Minha fila");
    await expect(page).not.toHaveURL(/#minha-conta$/);
    expect(errors).toEqual([]);
  });
}
