import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { startGatewayMock } from "../helpers/gateway-mock.js";
import { pay, setup } from "../helpers/payments.js";
import { clearDatabase, createLoggedInAgent, prisma } from "../helpers/test-app.js";

beforeEach(clearDatabase);
afterAll(() => prisma.$disconnect());

describe("GET /payments/:id", () => {
  it("devolve o pagamento sem os dados internos", async () => {
    const { gateway } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const created = await pay(ana, orderId);

    const response = await ana.get(`/payments/${created.body.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: created.body.id,
      orderId,
      status: "pending",
      amountCents: 3990,
      pixCode: created.body.pixCode,
      createdAt: expect.any(String),
    });
  });

  it("mostra o status do banco, sem consultar o gateway", async () => {
    const { gateway, mock } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    const { body } = await pay(ana, orderId);
    await prisma.payment.update({ where: { id: body.id }, data: { status: "approved" } });

    const response = await ana.get(`/payments/${body.id}`);

    expect(response.body.status).toBe("approved");
    // Só a criação chamou o gateway.
    expect(mock.requests).toBe(1);
  });

  it("dá a mesma resposta 404 para pagamento alheio e inexistente", async () => {
    const { gateway } = await startGatewayMock();
    const { app, ana, orderId } = await setup(gateway);
    const { body } = await pay(ana, orderId);
    const bia = await createLoggedInAgent(app, "bia@example.com");

    const notOwned = await bia.get(`/payments/${body.id}`);
    const unknown = await bia.get(`/payments/${randomUUID()}`);

    expect(notOwned.status).toBe(404);
    expect(notOwned.body.error.code).toBe("payment_not_found");
    expect(unknown.status).toBe(404);
    expect(unknown.body).toEqual(notOwned.body);
  });

  it("responde 401 sem login e 400 para um ID que não é UUID", async () => {
    const { gateway } = await startGatewayMock();
    const { app, ana, orderId } = await setup(gateway);
    const { body } = await pay(ana, orderId);

    await request(app).get(`/payments/${body.id}`).expect(401);
    await ana.get("/payments/123").expect(400);
  });
});
