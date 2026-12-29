import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PaymentGateway, SimulationAction } from "../../src/gateway/payment-gateway.js";
import { startGatewayMock } from "../helpers/gateway-mock.js";
import { pay, setup } from "../helpers/payments.js";
import { clearDatabase, createLoggedInAgent, createTestApp, prisma } from "../helpers/test-app.js";

beforeEach(clearDatabase);
afterAll(() => prisma.$disconnect());

/** Cria a API ligada ao mock e um pagamento pendente, já confirmado pelo gateway. */
async function setupPayment() {
  const { gateway, mock } = await startGatewayMock();
  const { app, ana, orderId } = await setup(gateway);
  const { body } = await pay(ana, orderId);
  return { app, ana, mock, orderId, paymentId: body.id as string };
}

type Agent = Awaited<ReturnType<typeof createLoggedInAgent>>;

async function simulate(agent: Agent, paymentId: string, action: SimulationAction) {
  return await agent.post(`/sandbox/payments/${paymentId}/simulate`).send({ action });
}

/** Status gravados do pagamento e do pedido dele. */
async function savedStatuses(paymentId: string) {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { order: true },
  });
  return { payment: payment.status, order: payment.order.status };
}

describe("POST /sandbox/payments/:id/simulate", () => {
  it.each([
    ["approve", "approved", "paid"],
    ["decline", "declined", "pending_payment"],
    ["cancel", "cancelled", "cancelled"],
    ["expire", "expired", "pending_payment"],
  ] as const)("%s leva o pagamento a %s e o pedido a %s", async (action, payment, order) => {
    const { ana, orderId, paymentId } = await setupPayment();

    const response = await simulate(ana, paymentId, action);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: paymentId,
      orderId,
      status: payment,
      amountCents: 3990,
      pixCode: expect.any(String),
      createdAt: expect.any(String),
    });
    await expect(savedStatuses(paymentId)).resolves.toEqual({ payment, order });
  });

  it.each(["decline", "expire"] as const)("depois de %s, uma nova tentativa paga o pedido", async (action) => {
    const { ana, orderId, paymentId } = await setupPayment();
    await simulate(ana, paymentId, action);

    const retry = await pay(ana, orderId);
    await simulate(ana, retry.body.id, "approve");

    expect(retry.status).toBe(201);
    const order = await ana.get(`/orders/${orderId}`);
    expect(order.body).toMatchObject({
      status: "paid",
      payment: { id: retry.body.id, status: "approved" },
    });
  });

  it("não aprova depois de cancelar, nem aceita novo pagamento", async () => {
    const { ana, mock, orderId, paymentId } = await setupPayment();
    await simulate(ana, paymentId, "cancel");
    const requestsBefore = mock.requests;

    const response = await simulate(ana, paymentId, "approve");

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("payment_already_final");
    expect(mock.requests).toBe(requestsBefore);
    await expect(savedStatuses(paymentId)).resolves.toEqual({
      payment: "cancelled",
      order: "cancelled",
    });
    const newPayment = await pay(ana, orderId);
    expect(newPayment.body.error.code).toBe("order_not_payable");
  });

  it("repetir a mesma ação devolve o mesmo resultado, sem chamar o gateway", async () => {
    const { ana, mock, paymentId } = await setupPayment();
    const first = await simulate(ana, paymentId, "approve");
    const requestsBefore = mock.requests;

    const second = await simulate(ana, paymentId, "approve");

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(mock.requests).toBe(requestsBefore);
  });

  it("responde 404 para pagamento alheio ou inexistente, 401 sem login e 422 para ação inválida", async () => {
    const { app, ana, paymentId } = await setupPayment();
    const bia = await createLoggedInAgent(app, "bia@example.com");

    for (const id of [paymentId, randomUUID()]) {
      const response = await simulate(bia, id, "approve");
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("payment_not_found");
    }
    await request(app).post(`/sandbox/payments/${paymentId}/simulate`).expect(401);
    await ana.post(`/sandbox/payments/${paymentId}/simulate`).send({ action: "pay" }).expect(422);
    await expect(savedStatuses(paymentId)).resolves.toMatchObject({ payment: "pending" });
  });

  it("não existe quando os controles estão desligados", async () => {
    const response = await request(createTestApp())
      .post(`/sandbox/payments/${randomUUID()}/simulate`)
      .send({ action: "approve" });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("route_not_found");
  });
});

describe("simulações simultâneas", () => {
  /** Gateway que só responde quando as duas simulações chegarem, para elas disputarem o banco. */
  async function setupRace() {
    const { gateway } = await startGatewayMock();
    let arrived = 0;
    const racing: PaymentGateway = {
      createPixPayment: (input) => gateway.createPixPayment(input),
      async simulate(id, action) {
        arrived += 1;
        while (arrived < 2) await new Promise((resolve) => setTimeout(resolve, 5));
        return gateway.simulate(id, action);
      },
    };
    const { ana, orderId } = await setup(racing);
    const { body } = await pay(ana, orderId);
    return { ana, paymentId: body.id as string };
  }

  it("aprovar e cancelar: só uma vale, e pedido e pagamento concordam", async () => {
    const { ana, paymentId } = await setupRace();

    const [approve, cancel] = await Promise.all([
      simulate(ana, paymentId, "approve"),
      simulate(ana, paymentId, "cancel"),
    ]);

    expect([approve.status, cancel.status].sort()).toEqual([200, 409]);
    await expect(savedStatuses(paymentId)).resolves.toEqual(
      approve.status === 200
        ? { payment: "approved", order: "paid" }
        : { payment: "cancelled", order: "cancelled" },
    );
  });

  it("aprovar duas vezes: as duas recebem o pagamento aprovado", async () => {
    const { ana, paymentId } = await setupRace();

    const responses = await Promise.all([
      simulate(ana, paymentId, "approve"),
      simulate(ana, paymentId, "approve"),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    await expect(savedStatuses(paymentId)).resolves.toEqual({ payment: "approved", order: "paid" });
  });
});

describe("falhas na simulação", () => {
  it.each([
    ["timeout", 504, "gateway_timeout"],
    ["error", 502, "gateway_unavailable"],
  ] as const)("no cenário %s, nada muda e dá para repetir", async (scenario, status, code) => {
    const { ana, mock, paymentId } = await setupPayment();
    mock.scenario = scenario;

    const failed = await simulate(ana, paymentId, "approve");

    expect(failed.status).toBe(status);
    expect(failed.body.error.code).toBe(code);
    await expect(savedStatuses(paymentId)).resolves.toEqual({
      payment: "pending",
      order: "pending_payment",
    });

    mock.scenario = "normal";
    const retried = await simulate(ana, paymentId, "approve");
    expect(retried.body.status).toBe("approved");
  });

  it("responde 409 se o gateway ainda não confirmou a criação", async () => {
    const { gateway, mock } = await startGatewayMock();
    const { ana, orderId } = await setup(gateway);
    mock.scenario = "error";
    await pay(ana, orderId);
    mock.scenario = "normal";
    const { id } = await prisma.payment.findFirstOrThrow();

    const response = await simulate(ana, id, "approve");

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("payment_not_confirmed");
  });

  it("desfaz a mudança do pagamento se o pedido não puder mudar", async () => {
    const { ana, orderId, paymentId } = await setupPayment();
    // Estado que a API não produz, criado à mão para a segunda metade da transação falhar.
    await prisma.order.update({ where: { id: orderId }, data: { status: "cancelled" } });

    const response = await simulate(ana, paymentId, "approve");

    expect(response.status).toBe(500);
    await expect(savedStatuses(paymentId)).resolves.toEqual({
      payment: "pending",
      order: "cancelled",
    });
  });
});
