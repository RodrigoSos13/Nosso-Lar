import { expect, test } from "@playwright/test";

test("navega, pesquisa e filtra em um catálogo responsivo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Imóveis para alugar", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole("link", { name: "Apartamentos", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Apartamento com varanda" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Casa térrea com jardim" })).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Buscar por título, bairro ou cidade" })
    .fill("Não localizado");
  await page.getByRole("button", { name: "Buscar imóveis" }).click();
  await expect(
    page.getByRole("heading", { name: "Nenhum imóvel corresponde aos filtros" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Limpar filtros", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Casa térrea com jardim" })).toBeVisible();
});

test("aplica filtros no modal e mantém a ordenação ao buscar", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /Filtros e ordenação/ });
  const dialog = page.getByRole("dialog", { name: "Filtros e ordenação" });
  await trigger.click();
  const sort = dialog.getByLabel("Ordenar por");
  await sort.selectOption("price-desc");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(sort).toHaveValue("recent");
  await sort.selectOption("price-asc");
  await dialog.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/sort=price-asc/);
  await expect(dialog).toBeHidden();

  await page.getByRole("textbox", { name: "Buscar por título, bairro ou cidade" }).fill("Centro");
  await page.getByRole("button", { name: "Buscar imóveis" }).click();
  await expect(page).toHaveURL(/sort=price-asc.*q=Centro/);
});

test("abre galeria, compartilha link e fornece Open Graph", async ({ page, context, request }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("link", { name: "Casa térrea com jardim" }).click();
  await expect(page.getByRole("heading", { name: "Casa térrea com jardim" })).toBeVisible();
  await page.getByRole("button", { name: "Mostrar foto 2" }).click();
  await page.getByRole("button", { name: "Ampliar" }).click();
  await expect(page.getByRole("dialog", { name: "Fotografia ampliada" })).toBeVisible();
  await expect(page.getByText("Foto 2 de 2")).toBeVisible();
  await page.getByRole("button", { name: "Fechar galeria" }).click();
  await page.getByRole("button", { name: "Compartilhar Casa térrea com jardim" }).click();
  await page.getByRole("button", { name: "Copiar link" }).click();
  await expect(page.getByText("Link copiado!")).toBeVisible();
  await expect(page.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/\?text=/,
  );
  const html = await request.get(page.url(), { headers: { "user-agent": "WhatsApp/2.0" } });
  const markup = await html.text();
  expect(markup).toMatch(/property="og:image" content="http:\/\/localhost:3100\/media\//);
  expect(markup).toContain('rel="canonical" href="http://localhost:3100/imoveis/casa-com-jardim"');
});

test("bloqueia o visitante sem sessão e protege upload", async ({ page, request }) => {
  const navigation = await page.goto("/admin/imoveis/novo");
  expect(navigation?.status()).toBe(401);
  const result = await request.post(
    "/api/admin/properties/00000000-0000-4000-8000-000000000001/photos",
    { headers: { origin: "http://localhost:3100" }, data: Buffer.from("fake") },
  );
  expect(result.status()).toBe(401);
  const foreignOrigin = await request.post("/api/admin/action", {
    headers: {
      origin: "https://outra-origem.example.test",
      "Cf-Access-Jwt-Assertion": process.env.E2E_ACCESS_TOKEN ?? "",
    },
    data: { type: "manage", id: null },
  });
  expect(foreignOrigin.status()).toBe(403);
});

test("o Worker público mantém o painel e a API administrativa fora do catálogo", async ({
  request,
}) => {
  const headers = { "Cf-Access-Jwt-Assertion": process.env.E2E_ACCESS_TOKEN ?? "" };
  const base = "http://localhost:3102";
  expect((await request.get(base + "/")).status()).toBe(200);
  expect((await request.get(base + "/admin", { headers })).status()).toBe(404);
  expect(
    (
      await request.post(base + "/api/admin/action", {
        headers,
        data: { type: "manage", id: null },
      })
    ).status(),
  ).toBe(404);
});
