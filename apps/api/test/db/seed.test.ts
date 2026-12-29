import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../../src/db/create-prisma-client.js";
import { products } from "../../src/db/seed/products.js";
import { seedProducts } from "../../src/db/seed/seed-products.js";
import { testDatabaseUrl } from "../helpers/database.js";

const prisma = createPrismaClient(testDatabaseUrl);
afterAll(() => prisma.$disconnect());

const buildProduct = () => ({
  slug: randomUUID(),
  name: "E-book",
  description: "Descrição",
  priceCents: 3990,
});

describe("catálogo de demonstração", () => {
  it("tem 6 produtos com slugs diferentes", () => {
    expect(products).toHaveLength(6);
    expect(new Set(products.map(({ slug }) => slug)).size).toBe(6);
  });

  it("tem slugs próprios para URL, textos preenchidos e preços em centavos", () => {
    for (const product of products) {
      expect(product.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(product.name.trim()).not.toBe("");
      expect(product.description.trim()).not.toBe("");
      expect(Number.isInteger(product.priceCents)).toBe(true);
    }
  });

  it("é aceito pelo banco e não duplica ao rodar de novo", async () => {
    await seedProducts(prisma, products);
    await seedProducts(prisma, products);

    const slugs = products.map(({ slug }) => slug);
    await expect(prisma.product.count({ where: { slug: { in: slugs } } })).resolves.toBe(
      products.length,
    );
  });
});

describe("seedProducts", () => {
  it("atualiza o produto existente e mantém ID e situação", async () => {
    const product = buildProduct();
    await seedProducts(prisma, [product]);
    const { id } = await prisma.product.update({
      where: { slug: product.slug },
      data: { active: false },
    });

    await seedProducts(prisma, [{ ...product, name: "Novo nome", priceCents: 5990 }]);

    await expect(prisma.product.findUnique({ where: { slug: product.slug } })).resolves.toMatchObject(
      { id, name: "Novo nome", priceCents: 5990, active: false },
    );
  });

  it("não grava nada se um dos produtos for inválido", async () => {
    const valid = buildProduct();
    const invalid = { ...buildProduct(), priceCents: 0 };

    await expect(seedProducts(prisma, [valid, invalid])).rejects.toThrow(
      "products_price_cents_positive",
    );

    await expect(prisma.product.findUnique({ where: { slug: valid.slug } })).resolves.toBeNull();
  });
});
