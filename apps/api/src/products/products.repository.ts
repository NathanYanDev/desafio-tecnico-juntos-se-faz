import type { PrismaClient } from "../generated/prisma/client.js";

// Só o que a loja mostra. Um campo novo na tabela não aparece na API sem passar por aqui.
const publicFields = { id: true, slug: true, name: true, description: true, priceCents: true };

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

/** Busca um produto ativo pelo ID. Devolve `null` se ele não existir ou estiver inativo. */
export function findActiveProductById(prisma: PrismaClient, id: string) {
  return prisma.product.findUnique({ where: { id, active: true }, select: publicFields });
}
