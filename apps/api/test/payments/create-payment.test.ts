import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PaymentGatewayError } from "../../src/gateway/errors.js";
import { HttpPaymentGateway } from "../../src/gateway/http-payment-gateway.js";
import { startGatewayMock } from "../helpers/gateway-mock.js";
import { createOrder, pay, setup } from "../helpers/payments.js";
import { startServer } from "../helpers/start-server.js";
import { clearDatabase, createLoggedInAgent, prisma } from "../helpers/test-app.js";

beforeEach(clearDatabase);
afterAll(() => prisma.$disconnect());

describe("POST /orders/:id/payments", () => {
  it("cria o pagamento pendente com o valor do pedido e o código Pix", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    await prisma.product.updateMany({ data: { priceCents: 9990 } });

    const response = await pay(ana, orderId);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      orderId,
      status: "pending",
      amountCents: 3990,
      pixCode: expect.stringMatching(/^SIMULATED_PIX_NOT_PAYABLE_payments_/),
      createdAt: expect.any(String),
    });
    await expect(prisma.payment.findFirstOrThrow()).resolves.toMatchObject({
      id: response.body.id,
      gatewayPaymentId: expect.stringMatching(/^payments_/),
    });
  });

  it("ignora valor e status enviados pelo navegador", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);

    const response = await ana
      .post(`/orders/${orderId}/payments`)
      .set("Idempotency-Key", randomUUID())
      .send({ amountCents: 1, status: "approved" });

    expect(response.body).toMatchObject({ amountCents: 3990, status: "pending" });
  });

  it.each([undefined, "123"])("responde 400 para a chave %s", async (key) => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);

    const post = ana.post(`/orders/${orderId}/payments`);
    const response = await (key ? post.set("Idempotency-Key", key) : post);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toMatchObject([{ field: "Idempotency-Key" }]);
    await expect(prisma.payment.count()).resolves.toBe(0);
  });

  it("responde 401 sem login e 404 para pedido alheio ou inexistente", async () => {
    const { gateway, mock } = await startGatewayMock();
    const { app, orderId } = await setup(gateway);
    const bia = await createLoggedInAgent(app, "bia@example.com");

    await request(app).post(`/orders/${orderId}/payments`).expect(401);
    for (const id of [orderId, randomUUID()]) {
      const response = await pay(bia, id);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("order_not_found");
    }
    expect(mock.requests).toBe(0);
  });

  it.each(["paid", "cancelled"] as const)("responde 409 para pedido %s", async (status) => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    await prisma.order.update({ where: { id: orderId }, data: { status } });

    const response = await pay(ana, orderId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("order_not_payable");
  });
});

describe("idempotência", () => {
  it("devolve o mesmo pagamento ao repetir a chave, sem chamar o gateway de novo", async () => {
    const { gateway, mock } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const key = randomUUID();

    const first = await pay(ana, orderId, key);
    const second = await pay(ana, orderId, key);

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(mock.requests).toBe(1);
  });

  it("não diferencia maiúsculas no ID do pedido nem na chave", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const key = randomUUID();

    const first = await pay(ana, orderId.toUpperCase(), key.toUpperCase());
    const second = await pay(ana, orderId.toUpperCase(), key);

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
  });

  it("devolve o pagamento aprovado ao repetir a chave de um pedido já pago", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const key = randomUUID();
    const { body } = await pay(ana, orderId, key);
    await prisma.payment.update({ where: { id: body.id }, data: { status: "approved" } });
    await prisma.order.update({ where: { id: orderId }, data: { status: "paid" } });

    const response = await pay(ana, orderId, key);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: body.id, status: "approved" });
  });

  it("responde 409 para a mesma chave em outro pedido", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const otherOrderId = await createOrder(ana);
    const key = randomUUID();
    await pay(ana, orderId, key);

    const response = await pay(ana, otherOrderId, key);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("idempotency_key_reused");
  });

  it("responde 409 com o ID do pendente para uma chave nova", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const { body } = await pay(ana, orderId);

    const response = await pay(ana, orderId);

    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({ code: "payment_pending", paymentId: body.id });
  });
});

describe("requisições simultâneas", () => {
  it("com a mesma chave, criam um só pagamento e recebem a mesma resposta", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const key = randomUUID();

    const responses = await Promise.all([1, 2, 3].map(() => pay(ana, orderId, key)));

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 200, 201]);
    for (const { body } of responses) expect(body).toEqual(responses[0]!.body);
    await expect(prisma.payment.count()).resolves.toBe(1);
  });

  it("com chaves diferentes, só uma cria o pagamento", async () => {
    const { gateway, mock } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);

    const responses = await Promise.all([1, 2, 3].map(() => pay(ana, orderId)));

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    await expect(prisma.payment.count()).resolves.toBe(1);
    expect(mock.requests).toBe(1);
  });

  it("com a mesma chave em dois pedidos, só um a usa", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const otherOrderId = await createOrder(ana);
    const key = randomUUID();

    const responses = await Promise.all([pay(ana, orderId, key), pay(ana, otherOrderId, key)]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  it("não cria pagamento em um pedido que está sendo pago no mesmo instante", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    await pay(ana, orderId);

    // A aprovação já começou, mas ainda não foi confirmada, quando a nova tentativa chega.
    const attempt = await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: orderId }, data: { status: "paid" } });
      await tx.payment.updateMany({ where: { orderId }, data: { status: "approved" } });
      const response = pay(ana, orderId);
      await new Promise((resolve) => setTimeout(resolve, 300));
      // Em um objeto, para a transação não esperar a resposta, que só chega depois dela.
      return { response };
    });

    const response = await attempt.response;
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("order_not_payable");
    await expect(prisma.payment.count()).resolves.toBe(1);
  });
});

describe("falhas do gateway", () => {
  it.each([
    ["timeout", 504, "gateway_timeout"],
    ["error", 502, "gateway_unavailable"],
    ["rate_limit", 502, "gateway_unavailable"],
  ] as const)(
    "no cenário %s, mantém o pagamento pendente e a mesma chave tenta de novo",
    async (scenario, status, code) => {
      const { gateway, mock } = await startGatewayMock();
      const { ana, orderId } = await setup(gateway);
      const key = randomUUID();
      mock.scenario = scenario;

      const failed = await pay(ana, orderId, key);

      expect(failed.status).toBe(status);
      expect(failed.body.error.code).toBe(code);
      const saved = await prisma.payment.findFirstOrThrow();
      expect(saved).toMatchObject({ status: "pending", gatewayPaymentId: null });

      mock.scenario = "normal";
      const retried = await pay(ana, orderId, key);

      expect(retried.status).toBe(200);
      expect(retried.body).toMatchObject({
        id: saved.id,
        status: "pending",
        pixCode: expect.any(String),
      });
      await expect(prisma.payment.count()).resolves.toBe(1);
    },
  );

  it("marca failed quando o gateway recusa, e o pedido aceita outra chave", async () => {
    const { gateway } = await startGatewayMock({ clientToken: "token-errado" });
    const { ana, orderId } = await setup(gateway);
    const key = randomUUID();

    const response = await pay(ana, orderId, key);

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("payment_failed");
    await expect(prisma.payment.findFirstOrThrow()).resolves.toMatchObject({
      status: "failed",
      failureReason: "rejected:401",
    });
    await expect(prisma.order.findFirstOrThrow()).resolves.toMatchObject({
      status: "pending_payment",
    });

    const repeated = await pay(ana, orderId, key);
    expect(repeated.status).toBe(200);
    expect(repeated.body.status).toBe("failed");

    await pay(ana, orderId);
    await expect(prisma.payment.count()).resolves.toBe(2);
  });

  it("marca failed quando a resposta do gateway é incoerente", async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(201).end("{}");
    });
    const { ana, orderId } = await setup(
      new HttpPaymentGateway({ baseUrl, token: "token", timeoutMs: 1000 }),
    );

    const response = await pay(ana, orderId);

    expect(response.status).toBe(502);
    await expect(prisma.payment.findFirstOrThrow()).resolves.toMatchObject({
      status: "failed",
      failureReason: "invalid_response:201",
    });
  });

  it("não confirma um pagamento que outra requisição com a mesma chave já encerrou", async () => {
    const { ana, orderId } = await setup({
      // Enquanto esta chamada espera o gateway, a outra requisição é recusada e encerra o pagamento.
      async createPixPayment() {
        await prisma.payment.updateMany({ data: { status: "failed" } });
        return { gatewayPaymentId: "payments_atrasado", pixCode: "PIX-ATRASADO" };
      },
      simulate: () => Promise.reject(new Error("não usado")),
    });

    const response = await pay(ana, orderId);

    expect(response.body).toMatchObject({ status: "failed", pixCode: null });
    await expect(prisma.payment.findFirstOrThrow()).resolves.toMatchObject({
      status: "failed",
      gatewayPaymentId: null,
    });
  });

  it("não desfaz o que outra requisição com a mesma chave já confirmou", async () => {
    const { ana, orderId } = await setup({
      // Enquanto esta chamada falha, a outra requisição termina e grava os dados do gateway.
      async createPixPayment() {
        await prisma.payment.updateMany({
          data: { gatewayPaymentId: "payments_outra", pixCode: "PIX-OUTRA" },
        });
        throw new PaymentGatewayError("rejected", "recusado", { httpStatus: 422 });
      },
      simulate: () => Promise.reject(new Error("não usado")),
    });

    const response = await pay(ana, orderId);

    expect(response.body).toMatchObject({ status: "pending", pixCode: "PIX-OUTRA" });
  });
});
