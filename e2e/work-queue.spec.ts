import { test, expect } from "@playwright/test";

test("Minha fila: perfis, acesso negado, erro e estado vazio", async ({ page }) => {
  let role = "OPERACAO";
  let status = 403;
  let releaseResponse = () => {};
  const pendingResponse = new Promise<void>((resolve) => { releaseResponse = resolve; });
  await page.route("**/api/me", (route) => route.fulfill({
    json: { usuario: { id: "user", nome: "Pessoa de teste" }, empresas: [{ id: "company", nome: "Empresa de teste", papeis: [role] }] },
  }));
  await page.route("**/api/painel", (route) => route.fulfill({ json: { servicos: [] } }));
  await page.route("**/api/servicos?pendencia=DOCUMENTO", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/pendencias/minhas*", async (route) => {
    if (!new URL(route.request().url()).searchParams.has("ordem")) {
      await route.fulfill({ json: { total: 0, itens: [] } });
      return;
    }
    await pendingResponse;
    await route.fulfill({
      status,
      json: status === 200 ? { total: 0, itens: [], acoes: [] } : {
        message: status === 403 ? "Sem acesso a esta empresa." : "Fila temporariamente indisponível.",
      },
    });
  });
  await page.goto("/");
  const workspace = page.getByRole("navigation", { name: "Navegação principal" });
  await workspace.getByRole("button", { name: "Minha fila", exact: true }).click();
  const categories = page.getByRole("navigation", { name: "Categorias da fila" });
  await expect(categories.getByRole("button", { name: /Ajustes do cliente/ })).toBeVisible();
  await expect(categories.getByRole("button", { name: /Ações financeiras/ })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Carregando sua fila…");
  releaseResponse();
  await expect(page.getByRole("alert")).toHaveText("Sem acesso a esta empresa.");
  await expect(page.getByLabel("Buscar na fila")).toHaveCount(0);
  status = 500;
  await page.getByRole("button", { name: "Atualizar", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("Fila temporariamente indisponível.");
  status = 200;
  await page.getByRole("button", { name: "Atualizar", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Nenhum item nesta fila.");
  role = "FINANCEIRO";
  await page.reload();
  await workspace.getByRole("button", { name: "Minha fila", exact: true }).click();
  await expect(categories.getByRole("button", { name: /Ajustes do cliente/ })).toHaveCount(0);
  await expect(categories.getByRole("button", { name: /Ações financeiras/ })).toBeVisible();
});

test("Minha fila: nota registrada atualiza a contagem e mantém o próximo item selecionável", async ({ page }) => {
  const actions = ["SV-QA-01", "SV-QA-02"].map((code) => ({
    servico_id: code, codigo: code, titulo: code, cliente_nome: "Cliente de teste",
    responsavel_nome: "Pessoa de teste", executado_em: "2026-01-01", acao: "FATURAR",
  }));
  await page.route("**/api/me", (route) => route.fulfill({
    json: { usuario: { id: "user", nome: "Pessoa de teste" }, empresas: [{ id: "company", nome: "Empresa de teste", papeis: ["FINANCEIRO"] }] },
  }));
  await page.route("**/api/painel", (route) => route.fulfill({ json: { servicos: [] } }));
  await page.route("**/api/servicos?pendencia=DOCUMENTO", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/pendencias/minhas*", (route) => route.fulfill({
    json: { total: 0, itens: [], acoes: actions, total_acoes: actions.length },
  }));
  await page.route(/\/api\/servicos\/SV-QA-0[12]$/, (route) => route.fulfill({
    json: {
      titulo: route.request().url().split("/").at(-1), responsavel_nome: "Pessoa de teste",
      etapa: "LIBERADO", valor_centavos: "12300", descricao: "Serviço de teste",
      anexos: [], pendencias: [], evidencias_pendencia: [], respostas_aceite: [], eventos_auditoria: [],
      bloqueios_liberacao: { aceite: false, pendencias: [] },
    },
  }));
  let invoices = 0;
  await page.route("**/api/servicos/SV-QA-01/faturar", async (route) => {
    invoices += 1;
    expect(route.request().postDataJSON()).toMatchObject({ referencia_nota: "NF-QA", valor_centavos: "12300" });
    actions.shift();
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: "Minha fila", exact: true }).click();
  const tab = page.getByRole("navigation", { name: "Categorias da fila" }).getByRole("button", { name: /Ações financeiras/ });
  await tab.click();
  await expect(tab).toContainText("2");
  await page.getByRole("button", { name: "Registrar faturamento", exact: true }).click();
  await page.getByLabel("Referência da nota").fill("NF-QA");
  await page.getByRole("button", { name: "Registrar nota", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Faturamento registrado." })).toBeVisible();
  await expect(tab).toContainText("1");
  await expect(page.locator(".my-queue-group button")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".my-queue-item-heading")).toContainText("SV-QA-02");
  expect(invoices).toBe(1);
});
