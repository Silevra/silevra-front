import { expect, test } from "@playwright/test";

test("envia a revisão só para o contato de WhatsApp selecionado e com autorização", async ({ page }) => {
  const contactId = "00000000-0000-4000-8000-000000000012";
  const requestId = "00000000-0000-4000-8000-000000000013";
  const token = "a".repeat(43);
  const number = "15550100001";
  let connected = true;
  const sends: unknown[] = [];

  await page.route("**/api/contatos", async (route) => {
    const response = await route.fetch();
    const contacts = await response.json();
    const existing = contacts.find((item: { contato_profissional: string }) =>
      item.contato_profissional === "contato0@example.com");
    expect(existing).toBeDefined();
    await route.fulfill({ response, json: [...contacts, {
      ...existing, id: contactId, nome: "Contato de teste", tipo_canal: "WHATSAPP",
      contato_profissional: `+${number}`,
    }] });
  });
  await page.route("**/api/whatsapp", (route) => route.fulfill({ json: { disponivel: connected } }));
  await page.route("**/api/servicos/*/compartilhar", (route) => route.fulfill({
    json: { id: requestId, url: new URL(`/revisao/${token}`, route.request().url()).href },
  }));
  await page.route("**/api/servicos/*/revisao/whatsapp", (route) => {
    sends.push(route.request().postDataJSON());
    return route.fulfill({ json: { situacao: "ACEITO" } });
  });

  await page.goto("/");
  await page.getByLabel("E-mail profissional").fill("admin@silevra.demo");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.DEMO_PASSWORD ?? "Silevra-demo-2026!");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();
  await page.locator(".service-nav").getByRole("link", { name: "Serviços", exact: true }).click();
  await page.getByLabel("Buscar serviços", { exact: true }).fill("SV-0001");
  await page.getByRole("link", { name: "Abrir SV-0001", exact: true }).click();
  await page.getByRole("link", { name: "Versões e aceite", exact: true }).click();
  await page.getByRole("button", { name: "Criar link", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "Enviar para revisão" });
  const recipient = dialog.getByLabel("Contato destinatário");
  const generate = dialog.getByRole("button", { name: "Gerar link", exact: true });
  const send = dialog.getByRole("button", { name: "Enviar pelo WhatsApp" });

  await recipient.selectOption({ label: "Ana Lima · contato0@example.com" });
  await generate.click();
  await expect(dialog.getByLabel("Link privado")).toBeVisible();
  await expect(send).toHaveCount(0);

  await recipient.selectOption(contactId);
  await expect(dialog.getByLabel("Link privado")).toHaveCount(0);
  await generate.click();
  await expect(dialog.getByText(`WhatsApp de Contato de teste · +${number}`)).toBeVisible();
  await expect(send).toBeDisabled();
  await dialog.getByLabel("O contato autorizou receber esta revisão por WhatsApp.").check();
  await send.click();
  await expect(dialog.getByText("O WhatsApp aceitou a mensagem para envio.")).toBeVisible();
  expect(sends).toEqual([{
    solicitacao_id: requestId,
    token,
    numero: number,
    autorizacao_confirmada: true,
  }]);

  connected = false;
  await recipient.selectOption({ label: "Ana Lima · contato0@example.com" });
  await recipient.selectOption(contactId);
  await generate.click();
  await expect(dialog.getByText("WhatsApp Business ainda não conectado neste workspace.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Copiar link" })).toBeVisible();
});
