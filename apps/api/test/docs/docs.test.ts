import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { openApiDocument } from "../../src/docs/openapi.js";
import { createTestApp, prisma } from "../helpers/test-app.js";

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
