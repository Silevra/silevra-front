import { test, expect } from "@playwright/test";

// UI states only: real authorization/expiry/transactions are covered against
// PostgreSQL in the backend integration suite. No live demo records change.
for (const width of [1440, 390]) {
  test(`assinatura em Configurações em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    let status = "TESTE";
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json =
        path === "/api/me"
          ? {
              usuario: {
                id: "admin-ui",
                nome: "Admin fictício",
                email: "admin@example.test",
              },
              empresas: [
                {
                  id: "assinatura-ui",
                  nome: "Empresa fictícia",
                  papeis: ["ADMIN"],
                  validade_link_dias: 7,
                },
              ],
            }
          : path === "/api/assinatura"
            ? {
                status,
                inicio_teste: "2026-11-01T12:00:00Z",
                fim_teste: "2026-12-01T12:00:00Z",
                somente_consulta: status === "EXPIRADA",
              }
            : path === "/api/painel"
              ? {
                  pendente_centavos: "0",
                  liberado_centavos: "0",
                  faturado_centavos: "0",
                  pendencias_vencidas: 0,
                  media_dias_liberacao: null,
                  servicos: [],
                }
              : [];
      await route.fulfill({ json });
    });
    for (const [state, label] of [
      ["TESTE", "Teste grátis vigente"],
      ["ATIVA", "Assinatura ativa"],
      ["EXPIRADA", "Teste encerrado"],
    ]) {
      status = state;
      await page.goto("/", { waitUntil: "commit" });
      if (width < 700)
        await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page
        .getByRole("navigation", { name: "Navegação principal" })
        .getByRole("button", { name: "Configurações", exact: true })
        .click();
      const card = page.getByRole("region", { name: "Assinatura da empresa" });
      await page.getByRole("button", { name: "Assinatura", exact: true }).click();
      await expect(card.getByText(label, { exact: true })).toBeVisible();
      await expect(card).toContainText("01/12/2026");
      await expect(card.getByRole("button", { name: "Exportar registros e anexos", exact: true })).toBeVisible();
      await expect(card.getByRole("button")).toHaveCount(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (state === "EXPIRADA") {
        await expect(card.getByText("Modo de consulta", { exact: true })).toBeVisible();
        await expect(card).toContainText("ações financeiras estão bloqueados");
        await page.screenshot({
          path: info.outputPath("assinatura-expirada.png"),
          fullPage: true,
        });
      } else {
        await expect(card).toContainText("dispensa cartão");
      }
    }
    expect(errors).toEqual([]);
  });
}
