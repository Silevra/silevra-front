import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "no-preference" });

test("abre arquivos dentro da Silevra e confirma a exclusão nas telas de serviço", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("E-mail profissional").fill("admin@silevra.demo");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.DEMO_PASSWORD ?? "Silevra-demo-2026!");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(nav).toBeVisible();

  const me = await (await page.request.get("/api/me")).json();
  const headers = { "X-Empresa-Id": me.empresas[0].id };
  const clients = await (await page.request.get("/api/clientes", { headers })).json();
  const client = clients.find((entry: { nome: string }) => entry.nome === "Loja Atlântico");
  const code = `FILES-${randomUUID().slice(0, 8)}`;
  const pendingTitle = `Conferir documentos ${code}`;
  const created = await page.request.post("/api/servicos", { headers, data: {
    codigo: code, cliente_id: client.id, responsavel_usuario_id: me.usuario.id, titulo: "Teste de documentos",
    descricao: "Arquivos fictícios para validação.", valor_centavos: "1000", executado_em: "2026-11-23", exige_aceite: false,
  } });
  await expect(created).toBeOK();
  const { id } = await created.json();
  const basePath = `/api/servicos/${id}`;
  const pending = await page.request.post(basePath + "/pendencias", { headers, data: {
    tipo: "DOCUMENTO", descricao: pendingTitle, responsavel_usuario_id: me.usuario.id, obrigatoria: false,
  } });
  await expect(pending).toBeOK();
  const png = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 20;
    canvas.height = 20;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffba00";
    ctx.fillRect(0, 0, 20, 20);
    return canvas.toDataURL().split(",")[1];
  }), "base64");
  for (const name of ["ficha.png", "documentacao.png", "fila.png", "previa.png"]) {
    const uploaded = await page.request.post(basePath + "/anexos", {
      headers, multipart: { file: { name, mimeType: "image/png", buffer: png } },
    });
    await expect(uploaded).toBeOK();
  }

  const viewer = page.getByRole("dialog", { name: "Visualização do documento" });
  const confirmation = page.getByRole("dialog", { name: "Excluir arquivo", exact: true });
  async function openAndDelete(name: string, checkAnimation = false) {
    const view = page.getByRole("button", { name: `Visualizar ${name}`, exact: true });
    const remove = page.getByRole("button", { name: `Excluir ${name}`, exact: true });
    await view.click();
    const image = viewer.getByRole("img", { name, exact: true });
    await expect(image).toBeVisible();
    await expect(image).toHaveJSProperty("naturalWidth", 20);
    await viewer.getByRole("button", { name: "Fechar visualização" }).click();

    await remove.click();
    await expect(confirmation.getByText(name, { exact: true })).toBeVisible();
    await confirmation.getByRole("button", { name: "Cancelar" }).click();
    await expect(remove).toBeVisible();
    await remove.click();
    if (checkAnimation) {
      await page.evaluate(() => {
        document.addEventListener("animationstart", (event) => {
          if (event.animationName === "attachment-remove") document.documentElement.dataset.attachmentAnimation = "started";
        });
      });
    }
    await confirmation.getByRole("button", { name: "Excluir arquivo" }).click();
    if (checkAnimation) await expect(page.locator("html")).toHaveAttribute("data-attachment-animation", "started");
    await expect(view).toHaveCount(0);
  }

  await page.goto(`/servicos/${id}/documentos-e-fotos`);
  await openAndDelete("ficha.png", true);
  await page.reload();
  await expect(page.getByRole("button", { name: "Visualizar ficha.png", exact: true })).toHaveCount(0);

  await nav.getByRole("link", { name: "Documentação", exact: true }).click();
  await page.getByRole("textbox", { name: "Buscar serviço ou cliente" }).fill(code);
  await page.getByRole("region", { name: "Serviços", exact: true }).getByRole("button", { name: new RegExp(code) }).click();
  await openAndDelete("documentacao.png");

  await nav.getByRole("link", { name: "Minha fila", exact: true }).click();
  await page.getByRole("textbox", { name: "Buscar na fila" }).fill(pendingTitle);
  await page.getByRole("button", { name: new RegExp(pendingTitle) }).click();
  await openAndDelete("fila.png");

  await nav.getByRole("link", { name: "Serviços", exact: true }).click();
  await page.getByRole("textbox", { name: "Buscar serviços", exact: true }).fill(code);
  await page.locator(".registry-name").filter({ hasText: code }).click();
  await expect(page.getByRole("dialog", { name: "Prévia do serviço" })).toBeVisible();
  await openAndDelete("previa.png");
  await expect(page.getByRole("dialog", { name: "Prévia do serviço" })).toContainText("Nenhum arquivo disponível.");
  const final = await page.request.get(basePath, { headers });
  await expect(final).toBeOK();
  expect((await final.json()).anexos).toEqual([]);
});
