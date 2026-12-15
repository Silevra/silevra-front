import { expect, test } from "@playwright/test";

test("conecta a caixa da empresa e responde um e-mail na ficha do serviço", async ({ page }) => {
  const inbox = { id: "mailbox-test", provider: "outlook", address: "revisoes@example.test" };
  const recipient = "contato0@example.com";
  const reviewToken = "a".repeat(43);
  const requests: Record<string, unknown>[] = [];
  const sent: Record<string, unknown>[] = [];
  let connected = false;
  let replied = false;
  await page.route("**/api/email/connection", (route) => {
    if (route.request().method() === "POST") {
      requests.push(route.request().postDataJSON());
      connected = true;
      return route.fulfill({ json: {
        url: new URL("/api/email/oauth/outlook/callback?code=test", route.request().url()).href,
      } });
    }
    return route.fulfill({ json: { mailbox: connected ? inbox : null, providers: { gmail: true, outlook: true } } });
  });
  await page.route("**/api/email/oauth/outlook/callback?code=test", (route) =>
    route.fulfill({ status: 302, headers: { Location: "/configuracoes/integracoes#email-connected" } }));
  await page.route("**/api/servicos/*/compartilhar", (route) => route.fulfill({
    json: { id: "review-request", url: new URL(`/revisao/${reviewToken}`, route.request().url()).href },
  }));
  await page.route("**/api/servicos/*/revisao/email", (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { status: "accepted", threadId: "email-thread" } });
  });
  await page.route("**/api/servicos/*/email", (route) => route.fulfill({
    json: { mailbox: inbox, threads: [{
      id: "email-thread", available: true, status: "accepted", subject: "Revisão do serviço SV-0001", recipient,
    }] },
  }));
  await page.route("**/api/servicos/*/email/email-thread", (route) => {
    if (route.request().method() === "POST") {
      sent.push(route.request().postDataJSON());
      replied = true;
      return route.fulfill({ json: { status: "accepted", threadId: "email-thread" } });
    }
    const messages = [{
      id: "client-reply", from: recipient, incoming: true, canReply: true, date: "", text: "Recebemos o link de revisão.",
    }];
    if (replied) messages.push({
      id: "team-reply", from: inbox.address, incoming: false, canReply: false, date: "", text: "Obrigado pelo retorno.",
    });
    return route.fulfill({ json: { messages } });
  });

  await page.goto("/configuracoes/integracoes");
  await page.getByLabel("E-mail profissional").fill("admin@silevra.demo");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.DEMO_PASSWORD ?? "Silevra-demo-2026!");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();
  await expect(page.getByRole("button", { name: "Conectar Gmail" })).toBeEnabled();
  await page.getByRole("button", { name: "Conectar Outlook" }).click();
  await expect(page.getByRole("status")).toHaveText("Caixa de e-mail conectada.");
  await expect(page.getByText(inbox.address, { exact: true })).toBeVisible();
  expect(requests).toEqual([{ provider: "outlook" }]);

  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Serviços", exact: true }).click();
  await page.getByRole("textbox", { name: "Buscar serviços", exact: true }).fill("SV-0001");
  await page.getByRole("link", { name: "Abrir SV-0001", exact: true }).click();
  await page.getByRole("link", { name: "Versões e aceite" }).click();
  await page.getByRole("button", { name: "Criar link", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Enviar para revisão" });
  await dialog.getByLabel("Contato destinatário").selectOption({ label: `Ana Lima · ${recipient}` });
  await dialog.getByRole("button", { name: "Gerar link" }).click();
  await dialog.getByRole("button", { name: "Enviar por e-mail" }).click();
  await expect(dialog.getByRole("status")).toHaveText("E-mail aceito pelo provedor.");
  await dialog.getByRole("button", { name: "Fechar", exact: true }).click();

  await page.getByRole("link", { name: "Comunicações", exact: true }).click();
  await expect(page).toHaveURL(/\/comunicacoes$/);
  await expect(page.getByText("Recebemos o link de revisão.")).toBeVisible();
  await page.getByRole("button", { name: "Responder", exact: true }).click();
  await page.getByRole("textbox", { name: `Resposta para ${recipient}` }).fill("Obrigado pelo retorno.");
  await page.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(page.getByText("Obrigado pelo retorno.", { exact: true })).toBeVisible();
  expect(sent).toEqual([
    { requestId: "review-request", token: reviewToken, recipient },
    { requestId: expect.any(String), messageId: "client-reply", text: "Obrigado pelo retorno." },
  ]);
});
