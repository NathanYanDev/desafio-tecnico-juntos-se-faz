import { randomUUID } from "node:crypto";
import type { PaymentGateway } from "../../src/gateway/payment-gateway.js";
import { createLoggedInAgent, createProduct, createTestApp } from "./test-app.js";

type Agent = Awaited<ReturnType<typeof createLoggedInAgent>>;

/** Cria um pedido de R$ 39,90 e devolve o ID dele. */
export async function createOrder(agent: Agent): Promise<string> {
  const { id: productId } = await createProduct({ priceCents: 3990 });
  const { body } = await agent
    .post("/orders")
    .send({ productId, customerName: "Ana Souza", customerEmail: "ana@example.com" })
    .expect(201);
  return body.id;
}

/** Cria a API com o gateway informado, uma usuária logada e um pedido dela. */
export async function setup(gateway: PaymentGateway) {
  const app = createTestApp({ gateway, paymentSandboxControls: true, requestsPerMinute: 1000 });
  const ana = await createLoggedInAgent(app, "ana@example.com");
  return { app, ana, orderId: await createOrder(ana) };
}

/**
 * Pede a criação de um pagamento, com uma chave nova se nenhuma for informada.
 *
 * A requisição parte já na chamada, por causa do `await`. O Supertest sozinho só a enviaria quando
 * alguém esperasse a resposta.
 */
export async function pay(agent: Agent, orderId: string, key: string = randomUUID()) {
  return await agent.post(`/orders/${orderId}/payments`).set("Idempotency-Key", key);
}
