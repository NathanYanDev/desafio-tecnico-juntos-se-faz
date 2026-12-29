import request from "supertest";
import { describe, expect, it } from "vitest";
import { basePath, createApp } from "../src/app.js";

const token = "token-de-teste";
const authorization = `Bearer ${token}`;

function createNormalApp() {
  return createApp({ token, scenario: "normal" });
}

function postPayment(body: string | object) {
  return request(createNormalApp())
    .post(`${basePath}/payments`)
    .set("Authorization", authorization)
    .set("Content-Type", "application/json")
    .send(body);
}

describe("POST /payments", () => {
  it("cria um Pix pendente e devolve os campos enviados", async () => {
    const sent = { amount: 39.9, currency: "BRL", reference: "pedido-1", method: "pix" };

    const response = await postPayment(sent);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ...sent,
      id: expect.stringMatching(/^payments_[0-9a-f]{16}$/),
      type: "payments",
      status: "pending",
      environment: "staging",
      simulated: true,
      created_at: expect.any(String),
      pix_code: `SIMULATED_PIX_NOT_PAYABLE_${response.body.id}`,
    });
  });

  it("aceita corpo ausente, pois nenhum campo é obrigatório", async () => {
    const response = await request(createNormalApp())
      .post(`${basePath}/payments`)
      .set("Authorization", authorization);

    expect(response.status).toBe(201);
    expect(response.body.status).toBe("pending");
    expect(response.body).not.toHaveProperty("pix_code");
  });

  it("ignora campos desconhecidos e não deixa sobrescrever os definidos pela API", async () => {
    const response = await postPayment({ foo: "bar", id: "meu-id", simulated: false });

    expect(response.body).not.toHaveProperty("foo");
    expect(response.body.id).not.toBe("meu-id");
    expect(response.body.simulated).toBe(true);
  });

  it.each([
    ["approved", "approved"],
    ["declined", "declined"],
    ["failed", "failed"],
    ["cancelled", "pending"],
    ["qualquer", "pending"],
  ])("com status %s, responde %s", async (sent, expected) => {
    const response = await postPayment({ status: sent });

    expect(response.body.status).toBe(expected);
  });

  it("responde 400 para JSON inválido", async () => {
    const response = await postPayment("{ inválido");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "request_error" });
  });

  it("responde 413 para corpo acima de 32 KB", async () => {
    const response = await postPayment({ description: "a".repeat(33 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ error: "request_error" });
  });
});

describe("POST /payments/:id/<ação>", () => {
  it.each([
    ["approve", "approved"],
    ["decline", "declined"],
    ["cancel", "cancelled"],
    ["expire", "expired"],
  ])("%s responde %s, com o ID e o motivo informados", async (action, status) => {
    const response = await request(createNormalApp())
      .post(`${basePath}/payments/payments_demo/${action}`)
      .set("Authorization", authorization)
      .send({ reason: "teste" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: "payments_demo", status, reason: "teste" });
  });
});

describe("GET /health", () => {
  it("responde ok com token", async () => {
    const response = await request(createNormalApp())
      .get(`${basePath}/health`)
      .set("Authorization", authorization);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", environment: "staging", simulated: true });
  });
});
