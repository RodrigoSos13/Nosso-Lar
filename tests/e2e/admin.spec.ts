import { expect, test } from "@playwright/test";

test("cadastra, fotografa, publica, aluga, despublica e exclui pelo painel", async ({
  page,
  request,
}, testInfo) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(!email || !password, "Configure as credenciais do administrador descartável.");
  const title = `Casa para teste ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/admin");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email!);
  await page.getByLabel("Senha").fill(password!);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Seus imóveis" })).toBeVisible();
  await page.getByRole("link", { name: "Cadastrar imóvel" }).click();
  await expect(page.getByLabel("Cidade")).toHaveValue("Itaituba");
  await expect(page.getByLabel("UF")).toHaveValue("PA");
  for (const [label, value] of [
    ["Título", "X"],
    ["Descrição", "Casa com pátio coberto e jardim."],
    ["Bairro", "Aldeia"],
    ["Cidade", "Santarém"],
    ["UF", "PA"],
    ["Endereço completo", "Rua privada de teste 200"],
    ["Aluguel mensal (R$)", "1.200,00"],
    ["Nome do proprietário", "Responsável pelo teste"],
    ["WhatsApp com DDD", "(93) 99999-0000"],
  ])
    await page.getByLabel(label, { exact: false }).fill(value);
  await page.getByRole("button", { name: "Cadastrar imóvel" }).click();
  await expect(page.getByText("Revise os campos indicados.")).toBeVisible();
  await expect(page.getByLabel("Descrição")).toHaveValue("Casa com pátio coberto e jardim.");
  await page.getByLabel("Título").fill(title);
  await page.getByRole("button", { name: "Cadastrar imóvel" }).click();
  await expect(
    page.getByText("Imóvel cadastrado. Você já pode adicionar fotografias."),
  ).toBeVisible();
  await page
    .getByLabel("Selecionar fotografias")
    .setInputFiles(["public/demo/property-0.webp", "public/demo/property-3.webp"]);
  await page.getByRole("button", { name: "Enviar 2 fotos" }).click();
  await expect(page.getByText("Fotos enviadas.")).toBeVisible();
  await page.getByRole("button", { name: "Definir foto 2 como capa" }).click();
  await page.getByRole("button", { name: "Mover foto 2 para cima" }).click();
  await page.getByRole("button", { name: "Salvar alterações nas fotos" }).click();
  await expect(page.getByText("Fotografias atualizadas.")).toBeVisible();
  const editing = page.url();
  const privatePhoto = await page.locator(".managed-photo img").first().getAttribute("src");
  expect((await request.get(privatePhoto!)).status()).toBe(404);
  await page.getByRole("link", { name: "Ver prévia" }).click();
  await expect(page.getByText("Prévia privada do anúncio")).toBeVisible();
  await page.getByRole("link", { name: "Voltar à edição" }).click();
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  const link = page.getByRole("link", { name: "Ver anúncio público" });
  await expect(link).toBeVisible();
  const publicUrl = new URL((await link.getAttribute("href"))!, page.url()).href;
  await link.click();
  await expect(page).toHaveURL(publicUrl);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("Rua privada de teste 200")).toHaveCount(0);
  const whatsApp = page
    .getByRole("link", { name: /WhatsApp/ })
    .filter({ visible: true })
    .first();
  const href = await whatsApp.getAttribute("href");
  expect(new URL(href!).host).toBe("wa.me");
  expect(new URL(href!).searchParams.get("text")).toContain(title);
  await page
    .context()
    .route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp de teste" }));
  const popupOpening = page.waitForEvent("popup");
  await whatsApp.click();
  const popup = await popupOpening;
  await expect(popup).toHaveURL(href!);
  await popup.close();
  expect((await request.get(privatePhoto!)).status()).toBe(200);
  await page.goto(editing);
  await page.getByLabel("Alterar disponibilidade").selectOption("RENTED");
  await page.getByRole("button", { name: "Atualizar disponibilidade" }).click();
  await expect(page.getByText("Anúncio atualizado.")).toBeVisible();
  await page.goto(publicUrl);
  await expect(page.getByText("Este imóvel já foi alugado.")).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);
  await page.goto(editing);
  await page.getByRole("button", { name: "Despublicar" }).click();
  await expect(page.getByRole("button", { name: "Publicar", exact: true })).toBeVisible();
  expect((await request.get(publicUrl)).status()).toBe(404);
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar exclusão" }).click();
  await expect(page.getByText("Imóvel excluído.")).toBeVisible();
});
