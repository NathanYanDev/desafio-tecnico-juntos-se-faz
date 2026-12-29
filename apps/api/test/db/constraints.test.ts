import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../../src/db/create-prisma-client.js";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { testDatabaseUrl } from "../helpers/database.js";

const prisma = createPrismaClient(testDatabaseUrl);
afterAll(() => prisma.$disconnect());

// Cada teste cria os próprios registros, com valores únicos, e não depende dos demais.
const createUser = () =>
  prisma.user.create({ data: { email: `${randomUUID()}@exemplo.com`, passwordHash: "hash" } });

const createProduct = (priceCents = 3990) =>
  prisma.product.create({
    data: { slug: randomUUID(), name: "E-book", description: "Descrição", priceCents },
  });

async function createOrder(amountCents = 3990) {
  const [user, product] = await Promise.all([createUser(), createProduct()]);
  return prisma.order.create({
    data: {
      userId: user.id,
      productId: product.id,
      customerName: "Ana",
      customerEmail: "ana@exemplo.com",
      amountCents,
    },
  });
}

type PaymentData = Partial<Prisma.PaymentUncheckedCreateInput>;

const createPayment = (orderId: string, data: PaymentData = {}) =>
  prisma.payment.create({
    data: { idempotencyKey: randomUUID(), amountCents: 3990, ...data, orderId },
  });

const uniqueViolation = { code: "P2002" };
const foreignKeyViolation = { code: "P2003" };

describe("valores em centavos", () => {
  it.each([0, -1])("recusa %i em produto, pedido e pagamento", async (cents) => {
    const order = await createOrder();

    await expect(createProduct(cents)).rejects.toThrow("products_price_cents_positive");
    await expect(createOrder(cents)).rejects.toThrow("orders_amount_cents_positive");
    await expect(createPayment(order.id, { amountCents: cents })).rejects.toThrow(
      "payments_amount_cents_positive",
    );
  });

  it("aceita 1 centavo", async () => {
    await expect(createProduct(1)).resolves.toMatchObject({ priceCents: 1 });
  });
});

describe("pedido", () => {
  it("nasce aguardando pagamento e mantém o valor quando o preço do produto muda", async () => {
    const order = await createOrder(3990);

    await prisma.product.update({ where: { id: order.productId }, data: { priceCents: 5990 } });

    await expect(prisma.order.findUnique({ where: { id: order.id } })).resolves.toMatchObject({
      status: "pending_payment",
      amountCents: 3990,
    });
  });
});

describe("pagamento pendente único por pedido", () => {
  it("recusa um segundo pendente no mesmo pedido", async () => {
    const order = await createOrder();
    await createPayment(order.id);

    await expect(createPayment(order.id)).rejects.toMatchObject(uniqueViolation);
  });

  it("aceita só um entre vários criados ao mesmo tempo", async () => {
    const order = await createOrder();

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => createPayment(order.id)),
    );

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    for (const result of results) {
      if (result.status === "rejected") expect(result.reason).toMatchObject(uniqueViolation);
    }
  });

  it.each(["approved", "declined", "failed", "cancelled", "expired"] as const)(
    "não conta pagamentos em %s",
    async (status) => {
      const order = await createOrder();
      await createPayment(order.id, { status });
      await createPayment(order.id, { status });

      await expect(createPayment(order.id)).resolves.toMatchObject({ status: "pending" });
    },
  );

  it("permite pendentes em pedidos diferentes", async () => {
    const [first, second] = await Promise.all([createOrder(), createOrder()]);
    await createPayment(first.id);

    await expect(createPayment(second.id)).resolves.toBeDefined();
  });
});

describe("valores únicos", () => {
  it("recusa chave de idempotência repetida, mesmo em outro pedido", async () => {
    const [first, second] = await Promise.all([createOrder(), createOrder()]);
    const { idempotencyKey } = await createPayment(first.id);

    await expect(createPayment(second.id, { idempotencyKey })).rejects.toMatchObject(
      uniqueViolation,
    );
  });

  it("recusa ID do gateway repetido, mas aceita vários vazios", async () => {
    const [first, second, third] = await Promise.all([
      createOrder(),
      createOrder(),
      createOrder(),
    ]);
    const gatewayPaymentId = `payments_${randomUUID()}`;
    await createPayment(first.id, { gatewayPaymentId, status: "approved" });
    await createPayment(second.id);

    await expect(createPayment(third.id, { gatewayPaymentId })).rejects.toMatchObject(
      uniqueViolation,
    );
    await expect(createPayment(third.id)).resolves.toMatchObject({ gatewayPaymentId: null });
  });

  it("recusa slug repetido", async () => {
    const { slug } = await createProduct();

    await expect(
      prisma.product.create({
        data: { slug, name: "Outro", description: "Outro", priceCents: 100 },
      }),
    ).rejects.toMatchObject(uniqueViolation);
  });

  it("recusa e-mail repetido e e-mail com maiúsculas", async () => {
    const { email } = await createUser();
    const create = (value: string) =>
      prisma.user.create({ data: { email: value, passwordHash: "hash" } });

    await expect(create(email)).rejects.toMatchObject(uniqueViolation);
    await expect(create(`A${email}`)).rejects.toThrow("users_email_lowercase");
  });

  it("recusa hash de token repetido", async () => {
    const user = await createUser();
    const data = { userId: user.id, tokenHash: randomUUID(), expiresAt: new Date() };
    await prisma.session.create({ data });

    await expect(prisma.session.create({ data })).rejects.toMatchObject(uniqueViolation);
  });
});

describe("chaves estrangeiras", () => {
  it("recusa pagamento de pedido inexistente", async () => {
    await expect(createPayment(randomUUID())).rejects.toMatchObject(foreignKeyViolation);
  });

  it("impede apagar produto e usuário com pedido, e pedido com pagamento", async () => {
    const order = await createOrder();
    await createPayment(order.id);

    await expect(
      prisma.product.delete({ where: { id: order.productId } }),
    ).rejects.toMatchObject(foreignKeyViolation);
    await expect(prisma.user.delete({ where: { id: order.userId } })).rejects.toMatchObject(
      foreignKeyViolation,
    );
    await expect(prisma.order.delete({ where: { id: order.id } })).rejects.toMatchObject(
      foreignKeyViolation,
    );
  });

  it("apaga as sessões junto com o usuário", async () => {
    const user = await createUser();
    const session = await prisma.session.create({
      data: { userId: user.id, tokenHash: randomUUID(), expiresAt: new Date() },
    });

    await prisma.user.delete({ where: { id: user.id } });

    await expect(prisma.session.findUnique({ where: { id: session.id } })).resolves.toBeNull();
  });
});
