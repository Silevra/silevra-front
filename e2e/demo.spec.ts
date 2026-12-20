import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("fluxo completo em desktop e revisão no celular", async ({
  page,
  browser,
}) => {
  await page.goto("/", { waitUntil: "commit" });
  await page.getByLabel("E-mail profissional").fill("admin@silevra.demo");
  await page
    .getByLabel("Senha", { exact: true })
    .fill(process.env.DEMO_PASSWORD ?? "Silevra-demo-2026!");
  await page.getByRole("button", { name: "Entrar no workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Visão geral" }),
  ).toBeVisible();
  const documentationStage = page.locator(".operation-stages")
    .getByRole("button", { name: /^Documentação/ });
  const documentationCount = documentationStage.locator("strong");
  await expect(documentationCount).toHaveText(/^\d+$/);
  const initialDocumentCount = await documentationCount.innerText();
  const code = `E2E-${randomUUID().slice(0, 8)}`;
  await page.getByRole("button", { name: "Novo serviço", exact: true }).click();
  await page.getByRole("dialog", { name: "Novo serviço executado" })
    .getByLabel("Cliente", { exact: true })
    .selectOption({ label: "Loja Atlântico" });
  await page.getByLabel("Código do serviço").fill(code);
  await page
    .getByLabel("Título", { exact: true })
    .fill("Manutenção de demonstração");
  await page
    .getByLabel("Descrição do que foi executado")
    .fill("Limpeza, inspeção e verificação do equipamento.");
  await page.getByLabel("Valor (R$)").fill("3000.00");
  await page.getByLabel("Data de execução", { exact: true }).fill("2026-11-23");
  const createService = page.waitForRequest((request) =>
    request.method() === "POST" && new URL(request.url()).pathname === "/api/servicos"
  );
  await page.getByRole("button", { name: "Cadastrar serviço" }).click();
  expect((await createService).postDataJSON()).toMatchObject({ valor_centavos: "300000" });
  await expect(
    page.getByRole("heading", {
      name: "Manutenção de demonstração",
      exact: true,
    }),
  ).toBeVisible();
  await page.locator("input[type=file]").setInputFiles([
    {
      name: "ordem-servico.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF"),
    },
  ]);
  await expect(
    page.getByRole("checkbox", { name: "Compartilhar ordem-servico.pdf" }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", { name: "Compartilhar ordem-servico.pdf" })
    .check();
  const png = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 500;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#efede7";
    ctx.fillRect(0, 0, 800, 500);
    ctx.fillStyle = "#24252a";
    ctx.fillRect(95, 80, 610, 340);
    ctx.fillStyle = "#ffc800";
    ctx.font = "32px sans-serif";
    ctx.fillText("Evidência fictícia de manutenção", 150, 240);
    return canvas.toDataURL().split(",")[1];
  }), "base64");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
  await expect(
    page.getByRole("checkbox", { name: "Compartilhar foto.png" }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", { name: "Compartilhar ordem-servico.pdf" })
    .check();
  await page.getByRole("checkbox", { name: "Compartilhar foto.png" }).check();
  await page.getByRole("button", { name: "Nova pendência" }).click();
  await page
    .getByLabel("Descrição", { exact: true })
    .fill("Pedido de compra obrigatório");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  const blockers = page.getByRole("region", { name: "Condições para liberar" });
  await expect(blockers).toContainText("Receber o aceite do cliente");
  await expect(blockers.getByRole("link", { name: "Pedido de compra obrigatório" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Resolver pendências obrigatórias" })).toBeVisible();
  for (const description of ["Documento para conferir após faturar", "Documento opcional pendente"]) {
    await page.getByRole("button", { name: "Nova pendência" }).click();
    const documentPending = page.getByRole("dialog", { name: "Nova pendência" });
    await documentPending.getByLabel("Tipo", { exact: true }).selectOption("DOCUMENTO");
    await documentPending.getByLabel("Descrição", { exact: true }).fill(description);
    await documentPending.getByLabel("Obrigatória para liberar").uncheck();
    await documentPending.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(documentPending).toBeHidden();
  }
  async function share() {
    await page.getByRole("button", { name: "Gerar link de revisão" }).click();
    await page
      .getByLabel("Contato destinatário")
      .selectOption({ label: "Ana Lima · contato0@example.com" });
    await page.getByRole("button", { name: "Gerar link", exact: true }).click();
    const field = page.getByLabel("Link privado");
    await expect(field).toBeVisible();
    const link = await field.inputValue();
    await page.getByRole("button", { name: "Fechar", exact: true }).click();
    return link;
  }
  const first = await share();
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    deviceScaleFactor: 1,
  });
  const review = await mobile.newPage();
  await review.goto(first, { waitUntil: "commit" });
  await expect(
    review.getByRole("link", { name: "ordem-servico.pdf" }),
  ).toBeVisible();
  await review.getByRole("button", { name: "Visualizar foto.png" }).click();
  const publicViewer = review.getByRole("dialog", { name: "Visualização do documento" });
  await expect(publicViewer.getByRole("img", { name: "foto.png" })).toHaveJSProperty("naturalWidth", 800);
  await publicViewer.getByRole("button", { name: "Fechar visualização" }).click();
  await review
    .getByRole("button", { name: "Pedir correção", exact: true })
    .click();
  await review.getByLabel("Seu nome completo").fill("Ana Lima");
  await review
    .getByLabel("O que precisa ser corrigido?")
    .fill("Detalhar os equipamentos revisados.");
  await review
    .getByRole("button", { name: "Enviar pedido de correção" })
    .click();
  await expect(
    review.getByRole("heading", { name: "Pedido de correção registrado." }),
  ).toBeVisible();
  await page.reload({ waitUntil: "commit" });
  await page.locator(".service-nav").getByRole("link", { name: "Serviços", exact: true }).click();
  await page.getByLabel("Buscar serviços").fill(code);
  await page
    .getByRole("link", { name: `Abrir ${code}`, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Criar nova versão", exact: true })
    .click();
  await page
    .getByLabel("Descrição do que foi executado")
    .fill("Dois equipamentos revisados. Limpeza e testes concluídos.");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Criar nova versão", exact: true })
    .click();
  await expect(page.locator(".record-header")).toContainText("Versão 2");
  await review.goto(first, { waitUntil: "commit" });
  await expect(review.getByRole("alert")).toContainText("Link expirado");
  const next = await share();
  await review.goto(next, { waitUntil: "commit" });
  await review.getByLabel("Seu nome completo").fill("Ana Lima");
  await review.getByRole("button", { name: "Confirmar aprovação" }).click();
  await expect(
    review.getByRole("heading", { name: "Aprovação registrada." }),
  ).toBeVisible();
  const progress = review.getByRole("region", { name: "Acompanhamento do serviço" });
  await expect(progress).toContainText("Aceite confirmado");
  await expect(
    review.getByText("identidade declarada", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Conferir e liberar" })).toHaveCount(0);
  await page.getByRole("link", { name: "Ver pendência" }).click();
  await page.locator(".pending-row")
    .filter({ hasText: "Pedido de compra obrigatório" })
    .getByRole("button", { name: "Resolver", exact: true }).click();
  await page
    .getByLabel("Justificativa / resolução")
    .fill("Pedido conferido pelo financeiro.");
  await page.getByLabel("Referência do pedido conferido").fill("PC-DEMO-3000");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await page.getByRole("button", { name: "Conferir e liberar" }).click();
  await expect(
    page.getByRole("button", { name: "Registrar faturamento", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.locator(".pending-menu summary").click();
  const queue = page.getByRole("region", { name: "Minha próxima ação" });
  await expect(queue.getByRole("button", { name: new RegExp(`${code}.*Registrar faturamento`) })).toBeVisible({ timeout: 25_000 });
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Registrar faturamento", exact: true })
    .click();
  await page
    .getByLabel("Referência da nota", { exact: true })
    .fill(`NFS-${code}`);
  await page.getByLabel("Data de emissão", { exact: true }).fill("2026-11-25");
  await page
    .getByRole("button", { name: "Registrar nota", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Faturamento registrado" }),
  ).toBeVisible();
  await review.getByRole("button", { name: "Atualizar andamento" }).click();
  await expect(progress).toContainText("Faturamento registrado");
  await page.getByRole("navigation", { name: "Seções da ficha" })
    .getByRole("link", { name: /^Pendências/ }).click();
  const optionalPending = page.locator(".pending-row").filter({ hasText: "Documento para conferir após faturar" });
  await optionalPending.getByRole("button", { name: "Resolver", exact: true }).click();
  const postInvoiceResolution = page.getByRole("dialog", { name: "Resolver pendência" });
  await postInvoiceResolution.getByLabel("Justificativa / resolução").fill("Documento conferido após faturamento.");
  await postInvoiceResolution.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(optionalPending).toContainText("Documento conferido após faturamento.");
  await page.getByRole("button", { name: "Relatório PDF" }).click();
  const report = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar PDF" }).click();
  expect((await report).suggestedFilename()).toBe(`${code}-v2.pdf`);
  await (await report).saveAs("test-results/piloto-relatorio.pdf");
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await page.getByRole("button", { name: "Voltar para Serviços" }).click();
  await page.getByLabel("Buscar serviços").fill(code);
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: code })
      .getByRole("cell", { name: "Faturado", exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("silevra-exportacao.zip");
  await page.getByRole("link", { name: `Abrir ${code}`, exact: true }).click();
  await page.getByRole("button", { name: "Duplicar serviço" }).click();
  const copy = page.getByRole("dialog", { name: "Duplicar serviço" });
  await expect(copy.getByLabel("Data de execução")).toHaveValue("");
  await copy.getByLabel("Data de execução").fill("2026-11-24");
  await copy.getByRole("button", { name: "Criar cópia" }).click();
  await expect(page.getByRole("heading", { name: "Manutenção de demonstração" })).toBeVisible();
  await expect(page.getByText(`${code} · VERSÃO 2`, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Compartilhar foto.png" })).toHaveCount(0);
  await page.screenshot({
    path: "test-results/painel-desktop.png",
    fullPage: true,
  });
  await review.screenshot({
    path: "test-results/revisao-mobile.png",
    fullPage: true,
  });
  await mobile.close();

  await page.getByRole("button", { name: "Voltar para Serviços" }).click();
  await page.getByRole("link", { name: `Abrir ${code}`, exact: true }).click();
  await page.getByRole("button", { name: "Cancelar serviço", exact: true }).click();
  await page.getByLabel("Motivo do cancelamento").fill("Serviço encerrado com nota vigente.");
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByText(/Cancelado em.*Serviço encerrado com nota vigente/)).toBeVisible();

  await page.locator(".service-nav").getByRole("link", { name: "Faturamento", exact: true }).click();
  await page.getByRole("button", { name: /^Faturado/ }).click();
  await page.getByRole("textbox", { name: "Buscar serviços", exact: true }).fill(code);
  await page.getByLabel("Data inicial").fill("2026-11-25");
  await page.getByLabel("Data final").fill("2026-11-25");
  await expect(page.getByRole("heading", { name: /Notas registradas/ })).toBeVisible();
  const billed = page.getByRole("list", { name: "Fila do financeiro" }).getByRole("listitem");
  await expect(billed).toHaveCount(1);
  await expect(billed).toContainText(`Nota NFS-${code}`);
  await expect(billed).toContainText("Serviço cancelado");
  await expect(billed).toContainText("R$ 3.000,00");

  await page.locator(".service-nav").getByRole("link", { name: "Visão geral", exact: true }).click();
  await expect(documentationCount).toHaveText(initialDocumentCount);
  await documentationStage.click();
  await expect(page.getByRole("button", { name: /Requisitos pendentes/ }).locator("strong"))
    .toHaveText(initialDocumentCount);
});
