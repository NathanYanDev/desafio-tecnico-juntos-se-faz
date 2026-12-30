import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { OrderStatus } from "../../src/generated/prisma/client.js";
import {
  clearDatabase,
  createLoggedInAgent,
  createProduct,
  createTestApp,
  prisma,
} from "../helpers/test-app.js";

const app = createTestApp({ requestsPerMinute: 1000 });
const customer = { customerName: "Ana Souza", customerEmail: "ana@example.com" };

let ana: Awaited<ReturnType<typeof createLoggedInAgent>>;

beforeEach(async () => {
  await clearDatabase();
  ana = await createLoggedInAgent(app, "ana@example.com");
});
afterAll(() => prisma.$disconnect());

describe("POST /orders", () => {
  it("cria o pedido com o preço do produto", async () => {
    const product = await createProduct({ priceCents: 3990 });

    const response = await ana.post("/orders").send({ productId: product.id, ...customer });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      status: "pending_payment",
      amountCents: 3990,
      createdAt: expect.any(String),
      product: { id: product.id, slug: product.slug, name: product.name },
      payment: null,
    });
    const user = await prisma.user.findFirstOrThrow();
    await expect(prisma.order.findFirstOrThrow()).resolves.toMatchObject({
      id: response.body.id,
      userId: user.id,
      ...customer,
    });
  });

  it("ignora preço, status e dono enviados pelo navegador", async () => {
    const product = await createProduct({ priceCents: 3990 });
    const user = await prisma.user.findFirstOrThrow();

    const response = await ana.post("/orders").send({
      productId: product.id,
      ...customer,
      price: 0.01,
      priceCents: 1,
      amountCents: 1,
      status: "paid",
      userId: randomUUID(),
    });

    expect(response.status).toBe(201);
    await expect(prisma.order.findFirstOrThrow()).resolves.toMatchObject({
      amountCents: 3990,
      status: "pending_payment",
      userId: user.id,
    });
  });

  it("mantém o valor do pedido quando o preço do produto muda", async () => {
    const product = await createProduct({ priceCents: 3990 });
    const { body } = await ana.post("/orders").send({ productId: product.id, ...customer });

    await prisma.product.update({ where: { id: product.id }, data: { priceCents: 9990 } });

    const response = await ana.get(`/orders/${body.id}`);
    expect(response.body.amountCents).toBe(3990);
  });

  it("responde 401 sem login", async () => {
    const product = await createProduct();

    const response = await request(app)
      .post("/orders")
      .send({ productId: product.id, ...customer });

    expect(response.status).toBe(401);
    await expect(prisma.order.count()).resolves.toBe(0);
  });

  it("responde 404 para produto inexistente ou inativo", async () => {
    const inactive = await createProduct({ active: false });

    for (const productId of [randomUUID(), inactive.id]) {
      const response = await ana.post("/orders").send({ productId, ...customer });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("product_not_found");
    }
    await expect(prisma.order.count()).resolves.toBe(0);
  });

  it.each([
    ["productId", "123"],
    ["customerName", "   "],
    ["customerName", "a".repeat(121)],
    ["customerName", "Ana\u0000Souza"],
    ["customerEmail", "ana"],
  ])("responde 422 para %s inválido", async (field, value) => {
    const body = { productId: randomUUID(), ...customer, [field]: value };

    const response = await ana.post("/orders").send(body);

    expect(response.status).toBe(422);
    expect(response.body.error).toMatchObject({ code: "validation_error", details: [{ field }] });
  });
});

describe("GET /orders", () => {
  /** Grava um pedido direto no banco, para o teste escolher dono, status e data. */
  async function saveOrder(
    data: { email?: string; status?: OrderStatus; createdAt?: Date } = {},
  ): Promise<string> {
    const { email = "ana@example.com", ...order } = data;
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const product = await createProduct();
    const { id } = await prisma.order.create({
      data: { userId: user.id, productId: product.id, amountCents: 3990, ...customer, ...order },
    });
    return id;
  }

  const getIds = (response: request.Response) =>
    response.body.items.map(({ id }: { id: string }) => id);

  it("lista só os pedidos do usuário, sem os dados do comprador", async () => {
    await createLoggedInAgent(app, "bia@example.com");
    await saveOrder({ email: "bia@example.com" });
    const id = await saveOrder();

    const response = await ana.get("/orders");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [
        {
          id,
          status: "pending_payment",
          amountCents: 3990,
          createdAt: expect.any(String),
          product: { id: expect.any(String), slug: expect.any(String), name: "E-book" },
        },
      ],
      page: 1,
      pageSize: 12,
      total: 1,
    });
  });

  it("divide em páginas, do mais recente ao mais antigo", async () => {
    const middle = await saveOrder({ createdAt: new Date("2026-01-02") });
    const oldest = await saveOrder({ createdAt: new Date("2026-01-01") });
    const newest = await saveOrder({ createdAt: new Date("2026-01-03") });

    const first = await ana.get("/orders?pageSize=2");
    const second = await ana.get("/orders?pageSize=2&page=2");

    expect(getIds(first)).toEqual([newest, middle]);
    expect(getIds(second)).toEqual([oldest]);
    expect(second.body).toMatchObject({ page: 2, pageSize: 2, total: 3 });
  });

  it("filtra por status, inclusive no total", async () => {
    await saveOrder();
    const paid = await saveOrder({ status: "paid" });

    const response = await ana.get("/orders?status=paid");

    expect(getIds(response)).toEqual([paid]);
    expect(response.body.total).toBe(1);
  });

  it.each(["status=pago", "page=0", "pageSize=51"])("responde 400 para %s", async (query) => {
    const response = await ana.get(`/orders?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: "invalid_request",
      details: [{ field: query.split("=")[0] }],
    });
  });

  it("responde 401 sem login", async () => {
    await request(app).get("/orders").expect(401);
  });
});

describe("GET /orders/:id", () => {
  async function createOrder(): Promise<string> {
    const { id: productId } = await createProduct();
    const { body } = await ana.post("/orders").send({ productId, ...customer });
    return body.id;
  }

  it("devolve só o último pagamento, sem dados internos nem do comprador", async () => {
    const orderId = await createOrder();
    const last = await prisma.payment.create({
      data: {
        orderId,
        idempotencyKey: "segunda",
        amountCents: 3990,
        pixCode: "PIX",
        createdAt: new Date("2026-01-02"),
      },
    });
    // Gravado depois, mas com data anterior: o que vale é a data.
    await prisma.payment.create({
      data: {
        orderId,
        idempotencyKey: "primeira",
        amountCents: 3990,
        status: "declined",
        createdAt: new Date("2026-01-01"),
      },
    });

    const response = await ana.get(`/orders/${orderId}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: orderId,
      status: "pending_payment",
      amountCents: 3990,
      createdAt: expect.any(String),
      product: { id: expect.any(String), slug: expect.any(String), name: "E-book" },
      payment: { id: last.id, status: "pending", pixCode: "PIX" },
    });
  });

  it("dá a mesma resposta 404 para pedido alheio e inexistente", async () => {
    const orderId = await createOrder();
    const bia = await createLoggedInAgent(app, "bia@example.com");

    const notOwned = await bia.get(`/orders/${orderId}`);
    const unknown = await bia.get(`/orders/${randomUUID()}`);

    expect(notOwned.status).toBe(404);
    expect(notOwned.body.error.code).toBe("order_not_found");
    expect(unknown.status).toBe(404);
    expect(unknown.body).toEqual(notOwned.body);
  });

  it("responde 401 sem login", async () => {
    await request(app).get(`/orders/${await createOrder()}`).expect(401);
  });

  it("responde 400 para um ID que não é UUID", async () => {
    const response = await ana.get("/orders/123");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("invalid_request");
  });
});
