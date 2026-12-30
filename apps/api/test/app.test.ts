import type { Express } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { captureLogs } from "./helpers/log-capture.js";
import { createTestApp, webOrigin } from "./helpers/test-app.js";

describe("GET /health", () => {
  it("responde 200", async () => {
    const response = await request(createTestApp()).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});

describe("proteções HTTP", () => {
  it("envia os headers do Helmet e não anuncia o Express", async () => {
    const { headers } = await request(createTestApp()).get("/health");

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers).not.toHaveProperty("x-powered-by");
  });

  it("autoriza no CORS só a origem configurada", async () => {
    const { headers } = await request(createTestApp())
      .get("/health")
      .set("Origin", "https://outro-site.example");

    // O navegador bloqueia a leitura quando este valor é diferente da origem da página.
    expect(headers["access-control-allow-origin"]).toBe(webOrigin);
    expect(headers["access-control-allow-credentials"]).toBe("true");
  });

  it("responde 429 acima do limite, sem afetar o /health", async () => {
    const app = createTestApp({ requestsPerMinute: 1 });
    await request(app).get("/qualquer").expect(404);

    const response = await request(app).get("/qualquer");

    expect(response.status).toBe(429);
    expect(response.body).toEqual({
      error: { code: "too_many_requests", message: expect.any(String) },
    });
    expect(response.headers).toHaveProperty("retry-after");
    await request(app).get("/health").expect(200);
  });
});

describe("limite de login e cadastro", () => {
  it("soma as duas rotas e não afeta as demais", async () => {
    const app = createTestApp({ authRequestsPerMinute: 2 });
    // Sem corpo, a validação recusa antes de chegar ao banco.
    await request(app).post("/auth/login").expect(422);
    await request(app).post("/auth/register").expect(422);

    const response = await request(app).post("/auth/login");

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe("too_many_requests");
    await request(app).get("/auth/me").expect(401);
  });
});

describe("limite por IP atrás de um proxy", () => {
  // O proxy acrescenta o IP de quem o chamou no fim da lista.
  const getFrom = (app: Express, forwardedFor: string) =>
    request(app).get("/qualquer").set("X-Forwarded-For", forwardedFor);

  it("conta cada visitante separadamente e ignora IPs que ele mesmo informou", async () => {
    const app = createTestApp({ requestsPerMinute: 1, trustProxyHops: 1 });

    await getFrom(app, "203.0.113.1").expect(404);
    await getFrom(app, "203.0.113.2").expect(404);
    await getFrom(app, "198.51.100.9, 203.0.113.1").expect(429);
  });

  it("sem proxy configurado, ignora o header", async () => {
    const app = createTestApp({ requestsPerMinute: 1 });

    await getFrom(app, "203.0.113.1").expect(404);
    await getFrom(app, "203.0.113.2").expect(429);
  });
});

describe("erros da requisição", () => {
  it("responde 404 para rota inexistente", async () => {
    const response = await request(createTestApp()).get("/nao-existe");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: "route_not_found", message: expect.any(String) },
    });
  });

  it("responde 400 para JSON inválido, sem repetir o conteúdo enviado", async () => {
    const response = await request(createTestApp())
      .post("/qualquer")
      .type("json")
      .send("ana@example.com");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("invalid_json");
    expect(response.text).not.toContain("ana@");
  });

  it("responde 413 para corpo acima de 10 KB", async () => {
    const response = await request(createTestApp())
      .post("/qualquer")
      .send({ text: "a".repeat(10 * 1024) });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("payload_too_large");
  });
});

describe("log das requisições", () => {
  it("registra a requisição com o mesmo ID devolvido no header", async () => {
    const { logger, lines } = captureLogs();

    const response = await request(createTestApp({ logger }))
      .get("/health")
      .set("X-Request-Id", "id-do-cliente");

    const id = response.headers["x-request-id"];
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toMatchObject({
      req: { id, method: "GET", path: "/health" },
      res: { statusCode: 200 },
      responseTime: expect.any(Number),
    });
  });

  it("não registra corpo, query, token nem cookie", async () => {
    const { logger, lines } = captureLogs();

    await request(createTestApp({ logger }))
      .post("/qualquer?busca=dado-query")
      .set("Authorization", "Bearer dado-token")
      .set("Cookie", "session=dado-cookie")
      .send({ customerName: "dado-nome", customerEmail: "dado-email@example.com" });

    expect(lines).toHaveLength(1);
    expect(lines.join()).toContain("/qualquer");
    expect(lines.join()).not.toContain("dado-");
  });
});
