import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const product = "Guia prático de Git";

/** Vai do catálogo até a tela do pedido, criando a conta no caminho, como faria quem chega à loja. */
async function createOrder(page: Page) {
  // Um e-mail por teste: o banco não é apagado entre as execuções.
  const email = `${randomUUID()}@example.com`;

  await page.goto("/");
  await page.getByRole("link", { name: product }).click();
  await page.getByRole("link", { name: "Comprar com Pix" }).click();

  // Sem login, o checkout leva a esta tela e depois volta sozinho.
  await page.getByRole("link", { name: "Crie uma" }).click();
  await expect(page.getByRole("heading", { name: "Criar conta" })).toBeVisible();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-de-teste");
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByRole("heading", { name: "Finalizar compra" })).toBeVisible();
  await page.getByLabel("Nome").fill("Ana Souza");
  await expect(page.getByLabel("E-mail")).toHaveValue(email);
  await page.getByRole("button", { name: "Ir para o pagamento" }).click();
  await expect(page.getByRole("heading", { name: "Seu pedido" })).toBeVisible();
}

test("compra um material: cadastro, pedido, Pix e aprovação", async ({ page }) => {
  await createOrder(page);

  await page.getByRole("button", { name: "Gerar código Pix" }).click();
  await expect(page.getByText(/^SIMULATED_PIX_NOT_PAYABLE_/)).toBeVisible();
  await expect(page.getByText("Pagamento simulado.")).toBeVisible();
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByRole("heading", { name: "Pagamento aprovado" })).toBeVisible();

  // O status veio do banco, não só da tela: continua lá depois de recarregar e aparece no histórico.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Pagamento aprovado" })).toBeVisible();
  await page.getByRole("link", { name: "Pedidos" }).click();
  const order = page.getByRole("listitem").filter({ hasText: product });
  await expect(order.getByText("Pago", { exact: true })).toBeVisible();
  await expect(order.getByText("R$ 39,90")).toBeVisible();
});

test("depois de uma recusa, gera outro Pix no mesmo pedido e paga", async ({ page }) => {
  await createOrder(page);
  const orderUrl = page.url();
  const pixCode = page.getByText(/^SIMULATED_PIX_NOT_PAYABLE_/);

  await page.getByRole("button", { name: "Gerar código Pix" }).click();
  const firstCode = await pixCode.innerText();
  await page.getByRole("button", { name: "Recusar" }).click();
  await expect(page.getByRole("heading", { name: "Pagamento recusado" })).toBeVisible();

  await page.getByRole("button", { name: "Gerar novo Pix" }).click();
  await expect(pixCode).toBeVisible();
  await expect(pixCode).not.toHaveText(firstCode);
  await page.getByRole("button", { name: "Aprovar" }).click();

  await expect(page.getByRole("heading", { name: "Pagamento aprovado" })).toBeVisible();
  expect(page.url()).toBe(orderUrl);
});
