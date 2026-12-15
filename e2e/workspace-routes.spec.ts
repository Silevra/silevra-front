import { expect, test } from "@playwright/test";

test("URLs da Silevra preservam a página entre abas, login e histórico", async ({ page, context }) => {
  await page.goto("/relatorios");
  await expect(page).toHaveTitle("Acesso | Silevra Serviços");
  await page.getByLabel("E-mail profissional").fill("admin@silevra.demo");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.DEMO_PASSWORD ?? "Silevra-demo-2026!");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();
  await expect(page).toHaveURL(/\/relatorios$/);
  await expect(page).toHaveTitle("Relatórios | Silevra Serviços");

  const sidebar = page.getByRole("navigation", { name: "Navegação principal" });
  const [services] = await Promise.all([
    context.waitForEvent("page"),
    sidebar.getByRole("link", { name: "Serviços", exact: true }).click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await expect(services).toHaveURL(/\/servicos$/);
  await expect(services).toHaveTitle("Serviços | Silevra Serviços");
  await expect(page).toHaveTitle("Relatórios | Silevra Serviços");

  const serviceLink = services.getByRole("link", { name: "Abrir SV-0004", exact: true });
  await services.getByRole("textbox", { name: "Busca global de serviços" }).fill("SV-0004");
  await services.getByRole("textbox", { name: "Busca global de serviços" }).press("Enter");
  await expect(services).toHaveURL(/\/servicos\?busca=SV-0004$/);
  await expect(serviceLink).toBeVisible();
  await serviceLink.click();
  await expect(services).toHaveTitle(/SV-0004 · .+ \| Silevra Serviços/);
  const overviewUrl = services.url();
  await services.getByRole("link", { name: "Histórico", exact: true }).click();
  const historyUrl = services.url();
  expect(historyUrl).toMatch(/\/servicos\/[^/]+\/historico\?busca=SV-0004$/);
  await expect(services).toHaveTitle(/^Histórico \| SV-0004 ·/);
  await services.reload();
  await expect(services.getByRole("link", { name: "Histórico", exact: true })).toHaveAttribute("aria-current", "page");
  await services.goBack();
  await expect(services).toHaveURL(overviewUrl);
  await services.goForward();
  await expect(services).toHaveURL(historyUrl);
  await services.getByRole("button", { name: "Voltar para Serviços" }).click();
  await expect(services).toHaveURL(/\/servicos\?busca=SV-0004$/);
  await expect(serviceLink).toBeVisible();

  await sidebar.getByRole("link", { name: "Configurações", exact: true }).click();
  await page.getByRole("link", { name: "Sua conta", exact: true }).click();
  await expect(page).toHaveURL(/\/configuracoes\/minha-conta$/);
  await expect(page).toHaveTitle("Sua conta · Configurações | Silevra Serviços");
  await expect(services).toHaveTitle("Serviços | Silevra Serviços");
});
