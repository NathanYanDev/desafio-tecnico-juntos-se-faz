import request from "supertest";
import { describe, expect, it } from "vitest";
import { basePath, createApp } from "../src/app.js";

const token = "token-de-teste";
const authorization = `Bearer ${token}`;

function createNormalApp() {
  return createApp({ token, scenario: "normal" });
}

describe("contrato do gateway", () => {
  it("responde 401 sem token", async () => {
    const response = await request(createNormalApp()).post(`${basePath}/payments`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "invalid_token" });
  });

  it("responde 401 com token errado", async () => {
    const response = await request(createNormalApp())
      .post(`${basePath}/payments`)
      .set("Authorization", "Bearer outro-token");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "invalid_token" });
  });

  it.each([
    ["zero", 0],
    ["negativo", -10],
    ["texto", "39.9"],
    ["null", null],
  ])("responde 422 quando amount é %s", async (_description, amount) => {
    const response = await request(createNormalApp())
      .post(`${basePath}/payments`)
      .set("Authorization", authorization)
      .send({ amount });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ error: "invalid_amount" });
  });

  it("responde 404 para rota inexistente", async () => {
    // Com token: sem ele, a resposta seria 401 antes de chegar à rota.
    const response = await request(createNormalApp())
      .get(`${basePath}/nao-existe`)
      .set("Authorization", authorization);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "endpoint_not_found" });
  });

  it("GET continua pending depois de aprovar", async () => {
    // O mesmo app nas três chamadas: se ele guardasse estado, o GET mostraria approved.
    const app = createNormalApp();

    const created = await request(app)
      .post(`${basePath}/payments`)
      .set("Authorization", authorization)
      .send({ amount: 39.9, method: "pix" });
    const paymentUrl = `${basePath}/payments/${created.body.id}`;

    const approved = await request(app)
      .post(`${paymentUrl}/approve`)
      .set("Authorization", authorization);
    const consulted = await request(app).get(paymentUrl).set("Authorization", authorization);

    expect(approved.body).toMatchObject({ id: created.body.id, status: "approved" });
    expect(consulted.status).toBe(200);
    expect(consulted.body).toMatchObject({ id: created.body.id, status: "pending" });
  });
});
