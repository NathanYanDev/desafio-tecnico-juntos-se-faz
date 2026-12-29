import request from "supertest";
import { describe, expect, it } from "vitest";
import { basePath, createApp } from "../src/app.js";
import type { MockScenario } from "../src/config.js";

const token = "token-de-teste";
const authorization = `Bearer ${token}`;

function postWithScenario(scenario: MockScenario) {
  return request(createApp({ token, scenario }))
    .post(`${basePath}/payments`)
    .set("Authorization", authorization)
    .send({ amount: 10 });
}

describe("cenários de falha", () => {
  it("error responde 500", async () => {
    const response = await postWithScenario("error");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "request_error" });
  });

  it("unavailable responde 503", async () => {
    const response = await postWithScenario("unavailable");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: "sandbox_unavailable" });
  });

  it("rate_limit responde 429 sem JSON", async () => {
    const response = await postWithScenario("rate_limit");

    expect(response.status).toBe(429);
    expect(response.type).not.toBe("application/json");
  });

  it("timeout não responde", async () => {
    await expect(postWithScenario("timeout").timeout(150)).rejects.toMatchObject({ timeout: 150 });
  });

  it("não afeta o /health", async () => {
    const response = await request(createApp({ token, scenario: "error" }))
      .get(`${basePath}/health`)
      .set("Authorization", authorization);

    expect(response.status).toBe(200);
  });
});

describe("limites e configuração", () => {
  it("responde 503 quando o servidor está sem token", async () => {
    const response = await request(createApp({ token: undefined, scenario: "normal" }))
      .get(`${basePath}/health`)
      .set("Authorization", authorization);

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: "sandbox_unavailable" });
  });

  it("responde 429 depois de 120 requisições no mesmo minuto", async () => {
    const app = createApp({ token, scenario: "normal" });
    const getHealth = () =>
      request(app).get(`${basePath}/health`).set("Authorization", authorization);

    for (let i = 0; i < 120; i++) {
      expect((await getHealth()).status).toBe(200);
    }

    expect((await getHealth()).status).toBe(429);
  });
});
