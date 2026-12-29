import type { OrderStatus, PrismaClient } from "../generated/prisma/client.js";

// Só o que o histórico mostra. Nome e e-mail do comprador ficam de fora.
const summaryFields = {
  id: true,
  status: true,
  amountCents: true,
  createdAt: true,
  product: { select: { id: true, slug: true, name: true } },
};

const orderFields = {
  ...summaryFields,
  payments: {
    select: { id: true, status: true, pixCode: true },
    // Só a última tentativa. O ID desempata pagamentos do mesmo instante.
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    take: 1,
  },
};

export interface NewOrder {
  userId: string;
  productId: string;
  customerName: string;
  customerEmail: string;
  amountCents: number;
}

/** Grava um pedido, que começa aguardando pagamento, e devolve o ID dele. */
export function insertOrder(prisma: PrismaClient, order: NewOrder) {
  return prisma.order.create({ data: order, select: { id: true } });
}

/** Busca um pedido do usuário. Devolve `null` se ele não existir ou for de outra pessoa. */
export function findUserOrder(prisma: PrismaClient, userId: string, id: string) {
  return prisma.order.findUnique({ where: { id, userId }, select: orderFields });
}

/** Busca um trecho dos pedidos do usuário, do mais recente ao mais antigo. */
export function findUserOrders(
  prisma: PrismaClient,
  userId: string,
  status: OrderStatus | undefined,
  skip: number,
  take: number,
) {
  return prisma.order.findMany({
    // O Prisma ignora filtros `undefined`: sem status, vêm todos os pedidos do usuário.
    where: { userId, status },
    select: summaryFields,
    // O ID desempata pedidos do mesmo instante, para não se repetirem entre páginas.
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
  });
}

/** Conta os pedidos do usuário, com o mesmo filtro da listagem. */
export function countUserOrders(
  prisma: PrismaClient,
  userId: string,
  status: OrderStatus | undefined,
) {
  return prisma.order.count({ where: { userId, status } });
}
