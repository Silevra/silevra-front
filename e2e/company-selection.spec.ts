import { expect, test } from "@playwright/test";

test("cada aba salva e exporta dados da empresa que exibe", async ({ page, context }) => {
  const companies = [
    { id: "a", nome: "Empresa A", papeis: ["ADMIN"], validade_link_dias: 7 },
    { id: "b", nome: "Empresa B", papeis: ["ADMIN"], validade_link_dias: 7 },
  ];
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/me") {
      return route.fulfill({
        json: { usuario: { id: "user", nome: "Admin", email: "admin@example.test" }, empresas: companies },
      });
    }
    if (pathname === "/api/empresa" && request.method() === "PATCH") {
      const company = companies.find((item) => item.id === request.headers()["x-empresa-id"]);
      if (!company) return route.fulfill({ status: 403, json: { message: "Empresa inválida." } });
      company.nome = request.postDataJSON().nome;
      return route.fulfill({ json: { ok: true } });
    }
    if (pathname === "/api/exportar") {
      return route.fulfill({ contentType: "application/zip", body: "" });
    }
    return route.fulfill({ json: pathname === "/api/painel" ? { servicos: [] } : [] });
  });

  await page.goto("/");
  await expect(page.locator(".service-company")).toHaveText("Empresa A");
  await page.getByLabel("Menu da conta").click();
  await page.locator(".service-account-links").getByRole("link", { name: "Configurações" }).click();
  const companyName = page.getByLabel("Nome da empresa", { exact: true });
  await expect(companyName).toHaveValue("Empresa A");
  await companyName.fill("Empresa A atualizada");

  const otherTab = await context.newPage();
  await otherTab.goto("/");
  await otherTab.getByLabel("Menu da conta").click();
  await otherTab.getByLabel("Empresa", { exact: true }).selectOption("b");
  await expect(otherTab.locator(".service-company")).toHaveText("Empresa B");

  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Salvo com sucesso.")).toBeVisible();
  expect(companies.map((company) => company.nome)).toEqual(["Empresa A atualizada", "Empresa B"]);

  await page.reload();
  await expect(page.locator(".service-company")).toHaveText("Empresa A atualizada");
  await expect(companyName).toHaveValue("Empresa A atualizada");
  await page.getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Visão geral", exact: true }).click();
  const [exportRequest] = await Promise.all([
    page.waitForRequest((request) => new URL(request.url()).pathname === "/api/exportar"),
    page.getByRole("button", { name: "Exportar", exact: true }).click(),
  ]);
  expect(exportRequest.headers()["x-empresa-id"]).toBe("a");

  await otherTab.reload();
  await expect(otherTab.locator(".service-company")).toHaveText("Empresa B");
});
