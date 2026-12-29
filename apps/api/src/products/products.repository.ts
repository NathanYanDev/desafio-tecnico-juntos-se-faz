import type { PrismaClient } from "../generated/prisma/client.js";

// Só o que a loja mostra. Um campo novo na tabela não aparece na API sem passar por aqui.
const publicFields = { id: true, name: true, description: true, priceCents: true };

/** Busca um trecho dos produtos ativos, em ordem alfabética. */
export function findActiveProducts(prisma: PrismaClient, skip: number, take: number) {
  return prisma.product.findMany({
    where: { active: true },
    select: publicFields,
    // O ID desempata nomes iguais. Sem ele, um produto poderia se repetir entre páginas.
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip,
    take,
  });
}

/** Conta todos os produtos ativos. */
export function countActiveProducts(prisma: PrismaClient) {
  return prisma.product.count({ where: { active: true } });
}

// TODO(nathan): busca de um produto ativo por ID, para GET /products/:id.
