import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/me", (route) =>
    route.fulfill({ status: 401, json: { message: "Entre com uma conta de e-mail verificada." } }),
  );
});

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

test("retoma a sessão depois de um 429 sem reenviar o login", async ({ page }) => {
  let signIns = 0;
  let sessionChecks = 0;
  await page.route("**/api/auth/sign-in/email", (route) => {
    signIns++;
    return route.fulfill({ json: { user: { id: "user" } } });
  });
  await page.route("**/api/me", (route) => {
    if (signIns === 0) return route.fallback();
    if (++sessionChecks === 1) {
      return route.fulfill({
        status: 429,
        headers: { "Retry-After": "2" },
        json: { message: "Too Many Requests" },
      });
    }
    return route.fulfill({
      json: {
        usuario: { id: "user", nome: "Usuário de teste" },
        empresas: [{ id: "company", nome: "Empresa de teste", papeis: ["OPERACAO"] }],
      },
    });
  });
  await page.route("**/api/painel", (route) => route.fulfill({ json: { servicos: [] } }));
  await page.route("**/api/documentacao/resumo", (route) => route.fulfill({ json: { pendencias_abertas: 0 } }));
  await page.route("**/api/pendencias/minhas*", (route) => route.fulfill({ json: { itens: [] } }));
  await page.goto("/");
  await page.getByLabel("E-mail profissional").fill("teste@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();

  await expect(page.getByRole("alert")).toHaveText("Muitas requisições. Aguarde um momento e tente novamente.");
  await expect(page.getByRole("button", { name: "Aguarde…" })).toBeDisabled();
  await expect(page.getByLabel("Senha", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral" })).toBeVisible();
  expect(signIns).toBe(1);
  expect(sessionChecks).toBe(2);
});

test("o cadastro pelo convite retorna ao aceite após verificar o e-mail", async ({ page, context }) => {
  const invitation = "convite-de-teste";
  let callbackURL = "";
  let verified = false;
  let accepted = false;
  await context.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/auth/sign-up/email") {
      callbackURL = route.request().postDataJSON().callbackURL;
      return route.fulfill({ json: { token: null } });
    }
    if (pathname === "/api/auth/verify-email") {
      verified = true;
      return route.fulfill({ status: 302, headers: { location: callbackURL } });
    }
    if (pathname === "/api/me") {
      if (!verified) return route.fulfill({ status: 401, json: {} });
      return route.fulfill({ json: {
        usuario: { id: "user", nome: "Pessoa convidada" },
        empresas: accepted ? [{ id: "company", nome: "Equipe do convite", papeis: ["OPERACAO"] }] : [],
      } });
    }
    if (pathname === "/api/convites/aceitar") {
      expect(route.request().postDataJSON()).toEqual({ token: invitation });
      accepted = true;
      return route.fulfill({ json: { ok: true } });
    }
    if (pathname === "/api/painel") return route.fulfill({ json: { servicos: [] } });
    return route.fulfill({ json: [] });
  });

  await page.goto(`/?convite=${invitation}&next=https%3A%2F%2Fexample.test`);
  await page.getByRole("button", { name: "Criar uma conta", exact: true }).click();
  await page.getByLabel("Seu nome").fill("Pessoa convidada");
  await page.getByLabel("E-mail profissional").fill("convidada@example.test");
  await page.getByLabel("Senha", { exact: true }).fill("senha-de-teste");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Confira seu e-mail para verificar a conta.");
  expect(callbackURL).toBe(new URL(`/?convite=${invitation}`, page.url()).href);

  const confirmation = await context.newPage();
  await confirmation.goto("/api/auth/verify-email?token=verificacao-de-teste");
  await expect(confirmation.getByRole("heading", { name: "Você recebeu um convite." })).toBeVisible();
  await confirmation.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(confirmation.locator(".service-company")).toHaveText("Equipe do convite");
  expect(new URL(confirmation.url()).search).toBe("");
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
