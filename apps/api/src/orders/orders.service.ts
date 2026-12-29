import type { OrderStatus, PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import { getProduct } from "../products/products.service.js";
import { countUserOrders, findUserOrder, findUserOrders, insertOrder } from "./orders.repository.js";

export interface OrderInput {
  productId: string;
  customerName: string;
  customerEmail: string;
}

/**
 * Cria um pedido com o preço atual do produto, lido do banco.
 *
 * @throws {AppError} 404 `product_not_found`, se o produto não existir ou estiver inativo.
 */
export async function createOrder(prisma: PrismaClient, userId: string, input: OrderInput) {
  const product = await getProduct(prisma, input.productId);
  const { id } = await insertOrder(prisma, {
    userId,
    productId: product.id,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    amountCents: product.priceCents,
  });
  return getOrder(prisma, userId, id);
}

/**
 * Devolve um pedido do usuário com o último pagamento.
 *
 * @throws {AppError} 404 `order_not_found`. Vale também para o pedido de outra pessoa, para não
 * revelar que ele existe.
 */
export async function getOrder(prisma: PrismaClient, userId: string, id: string) {
  const order = await findUserOrder(prisma, userId, id);
  if (!order) throw new AppError(404, "order_not_found", "Pedido não encontrado.");

  // A consulta traz no máximo um pagamento: o mais recente.
  const { payments, ...data } = order;
  return { ...data, payment: payments[0] ?? null };
}

export interface OrderListQuery {
  status?: OrderStatus | undefined;
  page: number;
  pageSize: number;
}

/** Lista uma página dos pedidos do usuário, com filtro opcional por status. */
export async function listOrders(
  prisma: PrismaClient,
  userId: string,
  { status, page, pageSize }: OrderListQuery,
) {
  const items = await findUserOrders(prisma, userId, status, (page - 1) * pageSize, pageSize);
  const total = await countUserOrders(prisma, userId, status);
  return { items, page, pageSize, total };
}
