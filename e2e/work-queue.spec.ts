import { test, expect } from "@playwright/test";

const emptyCounts = { pendencias: 0, ajustes: 0, financeiro: 0 };

test("Minha fila: perfis, acesso negado, erro e estado vazio", async ({ page }) => {
  let role = "OPERACAO";
  let status = 403;
  let releaseResponse = () => {};
  const pendingResponse = new Promise<void>((resolve) => { releaseResponse = resolve; });
  await page.route("**/api/me", (route) => route.fulfill({
    json: { usuario: { id: "user", nome: "Pessoa de teste" }, empresas: [{ id: "company", nome: "Empresa de teste", papeis: [role] }] },
  }));
  await page.route("**/api/painel", (route) => route.fulfill({ json: { servicos: [] } }));
  await page.route("**/api/documentacao/resumo", (route) => route.fulfill({ json: { pendencias_abertas: 0 } }));
  await page.route("**/api/pendencias/minhas", (route) => route.fulfill({ json: { total: 0, itens: [] } }));
  await page.route("**/api/pendencias/minhas/pagina?*", async (route) => {
    await pendingResponse;
    await route.fulfill({
      status,
      json: status === 200 ? { total: 0, contagens: emptyCounts, itens: [], acoes: [] } : {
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
  await page.route("**/api/documentacao/resumo", (route) => route.fulfill({ json: { pendencias_abertas: 0 } }));
  await page.route("**/api/pendencias/minhas", (route) => route.fulfill({
    json: { total: 0, itens: [], acoes: actions, total_acoes: actions.length },
  }));
  await page.route("**/api/pendencias/minhas/pagina?*", (route) => {
    const financial = new URL(route.request().url()).searchParams.get("categoria") === "financeiro";
    return route.fulfill({ json: {
      total: financial ? actions.length : 0,
      contagens: { ...emptyCounts, financeiro: actions.length },
      itens: [], acoes: financial ? actions : [],
    } });
  });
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

test("Minha fila encontra tarefas fora da primeira página", async ({ page }) => {
  const pending = Array.from({ length: 51 }, (_, index) => ({
    id: String(index + 1),
    servico_id: "service",
    descricao: `Pendência de teste ${index + 1}`,
    codigo: "SV-QA",
    cliente_nome: "Cliente de teste",
    prazo: null,
    vencida: null,
  }));
  await page.route("**/api/**", (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname === "/api/me") return route.fulfill({
      json: { usuario: { id: "user", nome: "Pessoa de teste" }, empresas: [{ id: "company", nome: "Empresa de teste", papeis: ["OPERACAO"] }] },
    });
    if (pathname === "/api/painel") return route.fulfill({ json: { servicos: [] } });
    if (pathname === "/api/pendencias/minhas") return route.fulfill({ json: { total: 0, itens: [] } });
    if (pathname === "/api/pendencias/minhas/pagina") {
      const search = searchParams.get("busca") ?? "";
      const matches = pending.filter((item) => item.descricao.includes(search));
      const limit = Number(searchParams.get("limite"));
      const offset = (Number(searchParams.get("pagina")) - 1) * limit;
      return route.fulfill({ json: {
        total: matches.length, contagens: { ...emptyCounts, pendencias: pending.length },
        itens: matches.slice(offset, offset + limit), acoes: [],
      } });
    }
    if (pathname === "/api/servicos/service") return route.fulfill({
      json: { anexos: [], pendencias: [], evidencias_pendencia: [], respostas_aceite: [], eventos_auditoria: [] },
    });
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Navegação principal" })
    .getByRole("button", { name: "Minha fila", exact: true }).click();
  const rows = page.locator(".my-queue-scroll button");
  await expect(rows).toHaveCount(50);
  await expect(page.getByText("Página 1 de 2")).toBeVisible();
  await page.getByRole("button", { name: "Próxima página" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Pendência de teste 51");
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await page.getByRole("button", { name: "Página anterior" }).click();
  await expect(rows).toHaveCount(50);
  await page.getByRole("textbox", { name: "Buscar na fila" }).fill("teste 51");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Pendência de teste 51");
});
