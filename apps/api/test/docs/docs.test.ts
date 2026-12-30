import { createHmac, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { errorMessages } from "../../src/docs/examples.js";
import { openApiDocument } from "../../src/docs/openapi.js";
import { startGatewayMock } from "../helpers/gateway-mock.js";
import {
  clearDatabase,
  createProduct,
  createTestApp,
  prisma,
  webhookSecret,
} from "../helpers/test-app.js";

const app = createTestApp({ paymentSandboxControls: true });
afterAll(() => prisma.$disconnect());

/** Rotas do documento, como `["get", "/products/{id}"]`. */
const operations = Object.entries<object>(openApiDocument.paths).flatMap(([path, methods]) =>
  Object.keys(methods).map((method) => [method, path] as const),
);

describe("/docs", () => {
  it("abre a página do Swagger", async () => {
    const response = await request(app).get("/docs/");

    expect(response.status).toBe(200);
    expect(response.text).toContain("API da loja de produtos digitais");
  });

  it("documenta as 14 rotas da API", () => {
    expect(operations).toHaveLength(14);
  });

  it.each(operations)("%s %s existe na API", async (method, path) => {
    const url = path.replace("{id}", randomUUID());

    const response = await request(app)[method as "get" | "post"](url);

    // Outros erros são esperados, por falta de login ou de dados.
    expect(response.body.error?.code).not.toBe("route_not_found");
    expect(response.status).toBeLessThan(500);
    expect(Object.keys(openApiDocument.paths[path][method].responses)).toContain(
      String(response.status),
    );
  });

  it("só usa schemas que foram definidos", () => {
    const refs = JSON.stringify(openApiDocument).matchAll(/#\/components\/schemas\/(\w+)/g);

    for (const [, name] of refs) {
      expect(openApiDocument.components.schemas).toHaveProperty(name!);
    }
  });
});

/** Conteúdo JSON documentado para uma resposta. */
const documented = (method: string, path: string, status: number) =>
  openApiDocument.paths[path][method].responses[status].content["application/json"];

/** Troca cada valor pelo tipo dele, para comparar só os campos. De uma lista, basta o primeiro item. */
function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.slice(0, 1).map(shapeOf);
  if (typeof value !== "object" || value === null) return value === null ? null : typeof value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shapeOf(item)]));
}

describe("exemplos", () => {
  const sign = (body: string) => createHmac("sha256", webhookSecret).update(body).digest("hex");

  it("de sucesso têm os mesmos campos e tipos das respostas de uma compra", async () => {
    await clearDatabase();
    const { gateway } = await startGatewayMock();
    const agent = request.agent(createTestApp({ gateway, paymentSandboxControls: true }));
    const { id: productId } = await createProduct();
    const inputOf = (path: string) =>
      openApiDocument.paths[path].post.requestBody.content["application/json"].example as object;

    /** Faz a chamada, confere com o exemplo e devolve o corpo. */
    async function check(
      method: "get" | "post",
      path: string,
      status: number,
      { id = "", input, headers = {} }: { id?: string; input?: object; headers?: object } = {},
    ) {
      const call = agent[method](path.replace("{id}", id)).set(headers as Record<string, string>);
      const response = await (input ? call.send(input) : call);
      expect(response.status).toBe(status);
      expect(shapeOf(response.body)).toEqual(shapeOf(documented(method, path, status).example));
      return response.body as { id: string };
    }

    await check("get", "/health", 200);
    await check("post", "/auth/register", 201, { input: inputOf("/auth/register") });
    await check("post", "/auth/login", 200, { input: inputOf("/auth/login") });
    await check("get", "/auth/me", 200);
    await check("get", "/products", 200);
    await check("get", "/products/{id}", 200, { id: productId });
    const order = await check("post", "/orders", 201, {
      input: { ...inputOf("/orders"), productId },
    });
    await check("get", "/orders", 200);

    const headers = { "Idempotency-Key": randomUUID() };
    const payPath = "/orders/{id}/payments";
    const payment = await check("post", payPath, 201, { id: order.id, headers });
    await check("post", payPath, 200, { id: order.id, headers });
    await check("get", "/payments/{id}", 200, { id: payment.id });
    const simulatePath = "/sandbox/payments/{id}/simulate";
    await check("post", simulatePath, 200, { id: payment.id, input: inputOf(simulatePath) });
    await check("get", "/orders/{id}", 200, { id: order.id });

    // O pagamento já foi aprovado: o mesmo evento é aceito de novo, sem efeito.
    const { gatewayPaymentId } = await prisma.payment.findFirstOrThrow();
    const event = { ...inputOf("/webhooks/payments"), gatewayPaymentId };
    await check("post", "/webhooks/payments", 200, {
      input: event,
      headers: { "X-Webhook-Signature": sign(JSON.stringify(event)) },
    });
  });

  it("de validação são iguais às respostas", async () => {
    await clearDatabase();
    const agent = request.agent(app);
    const credentials = { email: "ana@example.com", password: "senha-de-teste" };
    await agent.post("/auth/register").send(credentials).expect(201);
    const id = randomUUID();
    const event = JSON.stringify({ gatewayPaymentId: "payments_x", status: "pending" });

    const cases = [
      ["post", "/auth/register", 422, { email: "ana", password: "1234" }],
      ["post", "/auth/login", 422, { email: "ana@example.com" }],
      ["post", "/orders", 422, { productId: id, customerName: "", customerEmail: "ana" }],
      ["post", "/sandbox/payments/{id}/simulate", 422, { action: "pay" }],
      ["post", "/webhooks/payments", 422, event],
      ["post", "/orders/{id}/payments", 400, {}],
      ["get", "/products", 400, "?page=0"],
      ["get", "/orders", 400, "?page=0"],
    ] as const;

    for (const [method, path, status, input] of cases) {
      const url = path.replace("{id}", id);
      const response = await (method === "get"
        ? agent.get(url + input)
        : agent
            .post(url)
            .type("json")
            .set("X-Webhook-Signature", sign(event))
            .send(input));
      const [example] = Object.values<{ value: unknown }>(documented(method, path, status).examples);

      expect(response.status).toBe(status);
      expect(response.body).toEqual(example!.value);
    }
  });

  it("de erro usam os códigos, os status e as mensagens do código da API", () => {
    const source = join(import.meta.dirname, "../../src");
    const thrown = readdirSync(source, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts") && !file.startsWith("generated"))
      .flatMap((file) => [
        ...readFileSync(join(source, file), "utf8").matchAll(
          /new AppError\(\s*(\d+),\s*"(\w+)",\s*"([^"]+)"/g,
        ),
      ])
      .map(([, status, code, message]) => `${status} ${code} ${message}`);

    const examples = operations.flatMap(([method, path]) =>
      Object.entries<{ content?: Record<string, { examples?: Record<string, unknown> }> }>(
        openApiDocument.paths[path][method].responses,
      ).flatMap(([status, response]) =>
        Object.keys(response.content?.["application/json"]?.examples ?? {}).map(
          (code) => `${status} ${code} ${errorMessages[code as keyof typeof errorMessages]}`,
        ),
      ),
    );

    expect(examples.length).toBeGreaterThan(0);
    for (const example of examples) expect(thrown).toContain(example);
  });
});
