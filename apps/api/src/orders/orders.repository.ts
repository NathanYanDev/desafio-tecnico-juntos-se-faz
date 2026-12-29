import type { PrismaClient } from "../generated/prisma/client.js";

// Só o que a tela do pedido mostra. Nome e e-mail do comprador ficam de fora.
const orderFields = {
  id: true,
  status: true,
  amountCents: true,
  createdAt: true,
  product: { select: { id: true, name: true } },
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
