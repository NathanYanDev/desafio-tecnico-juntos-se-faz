import { createHmac } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { startGatewayMock } from "../helpers/gateway-mock.js";
import { pay, setup } from "../helpers/payments.js";
import { clearDatabase, prisma, webhookSecret } from "../helpers/test-app.js";

beforeEach(clearDatabase);
afterAll(() => prisma.$disconnect());

/** Cria a API e um pagamento pendente, já confirmado pelo gateway. */
async function setupPayment() {
  const { gateway } = await startGatewayMock();
  const { app, ana, orderId } = await setup(gateway);
  await pay(ana, orderId);
  const { gatewayPaymentId } = await prisma.payment.findFirstOrThrow();
  return { app, gatewayPaymentId };
}

// Calculada aqui, sem usar a função da API, para um erro nela não passar despercebido.
const sign = (body: string, secret = webhookSecret) =>
  createHmac("sha256", secret).update(body).digest("hex");

/** Envia o corpo exatamente como informado, com a assinatura correta se nenhuma for dada. */
async function send(app: Express, body: string, signature = sign(body)) {
  return await request(app)
    .post("/webhooks/payments")
    .set("Content-Type", "application/json")
    .set("X-Webhook-Signature", signature)
    .send(body);
}

async function savedStatuses() {
  const payment = await prisma.payment.findFirstOrThrow({ include: { order: true } });
  return { payment: payment.status, order: payment.order.status };
}

const pending = { payment: "pending", order: "pending_payment" };

describe("POST /webhooks/payments", () => {
  it.each([
    ["approved", "paid"],
    ["declined", "pending_payment"],
    ["failed", "pending_payment"],
    ["cancelled", "cancelled"],
    ["expired", "pending_payment"],
  ])("%s leva o pedido a %s", async (status, order) => {
    const { app, gatewayPaymentId } = await setupPayment();

    const response = await send(app, JSON.stringify({ gatewayPaymentId, status }));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ received: true });
    await expect(savedStatuses()).resolves.toEqual({ payment: status, order });
  });

  it("aceita o mesmo evento várias vezes, em sequência ou ao mesmo tempo", async () => {
    const { app, gatewayPaymentId } = await setupPayment();
    const body = JSON.stringify({ gatewayPaymentId, status: "approved" });

    const responses = await Promise.all([send(app, body), send(app, body)]);
    responses.push(await send(app, body));

    expect(responses.map(({ status }) => status)).toEqual([200, 200, 200]);
    await expect(savedStatuses()).resolves.toEqual({ payment: "approved", order: "paid" });
  });

  it("responde 409 para um evento diferente em pagamento encerrado", async () => {
    const { app, gatewayPaymentId } = await setupPayment();
    await send(app, JSON.stringify({ gatewayPaymentId, status: "cancelled" }));

    const response = await send(app, JSON.stringify({ gatewayPaymentId, status: "approved" }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("payment_already_final");
    await expect(savedStatuses()).resolves.toEqual({ payment: "cancelled", order: "cancelled" });
  });

  it("responde 404 para um pagamento desconhecido", async () => {
    const { app } = await setupPayment();

    const response = await send(
      app,
      JSON.stringify({ gatewayPaymentId: "payments_outro", status: "approved" }),
    );

    expect(response.status).toBe(404);
    await expect(savedStatuses()).resolves.toEqual(pending);
  });
});

describe("assinatura", () => {
  it("vale sobre o corpo bruto, com os espaços que ele tiver", async () => {
    const { app, gatewayPaymentId } = await setupPayment();

    const response = await send(
      app,
      `{ "status" : "approved",\n  "gatewayPaymentId": "${gatewayPaymentId}" }`,
    );

    expect(response.status).toBe(200);
  });

  it("recusa corpo alterado, segredo errado, assinatura malformada e ausente", async () => {
    const { app, gatewayPaymentId } = await setupPayment();
    const body = JSON.stringify({ gatewayPaymentId, status: "approved" });
    const signatures = [
      sign(JSON.stringify({ gatewayPaymentId, status: "declined" })),
      sign(body, "outro-segredo"),
      "abc",
      "",
    ];

    for (const signature of signatures) {
      const response = await send(app, body, signature);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("invalid_signature");
    }
    await expect(savedStatuses()).resolves.toEqual(pending);
  });
});

describe("corpo inválido com assinatura correta", () => {
  it.each([
    ["{", 400, "invalid_json"],
    ["{}", 422, "validation_error"],
    ['{"gatewayPaymentId":"payments_x","status":"pending"}', 422, "validation_error"],
  ])("%s responde %i", async (body, status, code) => {
    const { app } = await setupPayment();

    const response = await send(app, body);

    expect(response.status).toBe(status);
    expect(response.body.error.code).toBe(code);
  });
});
