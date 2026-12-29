import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clearDatabase, createTestApp, prisma } from "../helpers/test-app.js";

const app = createTestApp();

beforeEach(clearDatabase);
afterAll(() => prisma.$disconnect());

function createProduct(data: { name?: string; active?: boolean } = {}) {
  return prisma.product.create({
    data: {
      slug: randomUUID(),
      name: "E-book",
      description: "Descrição",
      priceCents: 3990,
      ...data,
    },
  });
}

describe("GET /products", () => {
  it("lista os produtos ativos só com os campos públicos", async () => {
    const { id } = await createProduct();
    await createProduct({ active: false });

    const response = await request(app).get("/products");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [{ id, name: "E-book", description: "Descrição", priceCents: 3990 }],
      page: 1,
      pageSize: 12,
      total: 1,
    });
  });

  it("devolve lista vazia quando não há produtos", async () => {
    const response = await request(app).get("/products");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ items: [], page: 1, pageSize: 12, total: 0 });
  });

  it("divide em páginas por ordem alfabética", async () => {
    for (const name of ["C", "A", "B"]) await createProduct({ name });
    const getNames = async (page: number) => {
      const { body } = await request(app).get("/products").query({ page, pageSize: 2 });
      expect(body).toMatchObject({ page, pageSize: 2, total: 3 });
      return body.items.map(({ name }: { name: string }) => name);
    };

    await expect(getNames(1)).resolves.toEqual(["A", "B"]);
    await expect(getNames(2)).resolves.toEqual(["C"]);
    await expect(getNames(3)).resolves.toEqual([]);
  });

  it("usa o ID para ordenar nomes iguais", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push((await createProduct()).id);

    const { body } = await request(app).get("/products");

    expect(body.items.map(({ id }: { id: string }) => id)).toEqual(ids.sort());
  });

  it.each(["page=0", "page=abc", "page=1.5", "page=10001", "pageSize=0", "pageSize=51"])(
    "responde 400 para %s",
    async (query) => {
      const response = await request(app).get(`/products?${query}`);

      expect(response.status).toBe(400);
      expect(response.body.error).toEqual({
        code: "invalid_request",
        message: expect.any(String),
        details: [{ field: query.split("=")[0], message: expect.any(String) }],
      });
    },
  );
});

describe("GET /products/:id", () => {
  it("devolve o produto só com os campos públicos", async () => {
    const { id } = await createProduct();
    await createProduct({ name: "Outro produto" });

    const response = await request(app).get(`/products/${id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id,
      name: "E-book",
      description: "Descrição",
      priceCents: 3990,
    });
  });

  it("responde 404 para um ID que não existe", async () => {
    const response = await request(app).get(`/products/${randomUUID()}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("product_not_found");
  });

  it("responde 404 para um produto inativo", async () => {
    const { id } = await createProduct({ active: false });

    const response = await request(app).get(`/products/${id}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("product_not_found");
  });

  it("responde 400 para um ID que não é UUID", async () => {
    const response = await request(app).get("/products/123");

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: "invalid_request",
      details: [{ field: "id", message: "ID inválido" }],
    });
  });
});
