import { test, expect } from "@playwright/test";

test("exibe falhas de autenticação em português", async ({ page }) => {
  await page.route("**/api/auth/sign-in/email", (route) =>
    route.fulfill({
      status: 401,
      json: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" },
    }),
  );
  await page.goto("/", { waitUntil: "commit" });
  await page.getByLabel("E-mail profissional").fill("teste@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-incorreta");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();
  await expect(page.getByRole("alert")).toHaveText("E-mail ou senha inválidos.");
  await page.goto("/?error=INVALID_TOKEN", { waitUntil: "commit" });
  await expect(page.getByRole("alert")).toHaveText("Este link é inválido ou expirou. Solicite um novo.");
});

for (const width of [1440, 390]) {
  test(`acesso atualizado em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "commit" });
    await expect(
      page.getByRole("heading", { name: "Entre no seu workspace" }),
    ).toBeVisible();
    const logo = page.getByRole("img", { name: "Silevra", exact: true });
    await expect(logo).toBeVisible();
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.locator(".sv-show")).toBeVisible({
      visible: width > 1100,
    });
    const password = page.getByLabel("Senha", { exact: true });
    await password.fill("senha-de-teste");
    await page
      .getByRole("button", { name: "Mostrar senha", exact: true })
      .click();
    await expect(password).toHaveAttribute("type", "text");
    await page
      .getByRole("button", { name: "Ocultar senha", exact: true })
      .click();
    await expect(password).toHaveAttribute("type", "password");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("login.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Esqueci minha senha", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Recupere seu acesso." }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Enviar link de recuperação" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Criar uma conta", exact: true })
      .click();
    await expect(page.getByLabel("Seu nome")).toBeVisible();
    await page
      .getByRole("button", { name: "Já tenho uma conta", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Entrar no workspace" }),
    ).toBeVisible();
  });
}
