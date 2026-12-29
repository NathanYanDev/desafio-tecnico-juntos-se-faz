import type { OrderStatus, PaymentStatus, Prisma, PrismaClient } from "../generated/prisma/client.js";

const paymentFields = {
  id: true,
  orderId: true,
  status: true,
  amountCents: true,
  pixCode: true,
  gatewayPaymentId: true,
  createdAt: true,
};

/** Pagamento com os campos que o serviço usa. O ID do gateway não deve chegar ao cliente. */
export type PaymentRecord = Prisma.PaymentGetPayload<{ select: typeof paymentFields }>;

/**
 * Trava o pedido até o fim da transação. Quem mais quiser travá-lo espera, e ao continuar já enxerga
 * o que esta transação gravou.
 */
export async function lockOrder(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
}

/** Busca o que o pagamento precisa saber do pedido. `null` se ele não existir ou for de outra pessoa. */
export function findOrderToPay(tx: Prisma.TransactionClient, userId: string, orderId: string) {
  return tx.order.findUnique({
    where: { id: orderId, userId },
    select: { status: true, amountCents: true },
  });
}

/** Busca um pagamento pela chave de idempotência, em qualquer pedido. */
export function findPaymentByKey(tx: Prisma.TransactionClient, idempotencyKey: string) {
  return tx.payment.findUnique({ where: { idempotencyKey }, select: paymentFields });
}

/** Busca o pagamento pendente de um pedido. O banco garante que há no máximo um. */
export function findPendingPayment(tx: Prisma.TransactionClient, orderId: string) {
  return tx.payment.findFirst({ where: { orderId, status: "pending" }, select: { id: true } });
}

/** Grava um pagamento pendente. Falha com o erro `P2002` do Prisma se a chave já existir. */
export function insertPayment(
  tx: Prisma.TransactionClient,
  data: { orderId: string; idempotencyKey: string; amountCents: number },
) {
  return tx.payment.create({ data, select: paymentFields });
}

/** Busca um pagamento que já se sabe que existe. */
export function getPaymentById(tx: Prisma.TransactionClient, id: string) {
  return tx.payment.findUniqueOrThrow({ where: { id }, select: paymentFields });
}

/** Busca um pagamento do usuário. `null` se ele não existir ou for de um pedido de outra pessoa. */
export function findUserPayment(prisma: PrismaClient, userId: string, id: string) {
  return prisma.payment.findUnique({ where: { id, order: { userId } }, select: paymentFields });
}

/** Busca um pagamento pelo ID que o gateway deu a ele. */
export function findPaymentByGatewayId(prisma: PrismaClient, gatewayPaymentId: string) {
  return prisma.payment.findUnique({ where: { gatewayPaymentId }, select: paymentFields });
}

/** Muda o status de um pagamento, só se ele estiver pendente. Devolve `false` se não estava. */
export async function updatePendingPayment(
  tx: Prisma.TransactionClient,
  id: string,
  status: PaymentStatus,
): Promise<boolean> {
  const { count } = await tx.payment.updateMany({
    where: { id, status: "pending" },
    data: { status },
  });
  return count === 1;
}

/** Muda o status de um pedido, só se ele aguardar pagamento. Devolve `false` se não aguardava. */
export async function updatePendingOrder(
  tx: Prisma.TransactionClient,
  id: string,
  status: OrderStatus,
): Promise<boolean> {
  const { count } = await tx.order.updateMany({
    where: { id, status: "pending_payment" },
    data: { status },
  });
  return count === 1;
}

// Pagamento que o gateway ainda não confirmou. As duas gravações abaixo só valem nesse estado, porque
// outra requisição com a mesma chave pode ter terminado antes.
const unconfirmed = { status: "pending", gatewayPaymentId: null } as const;

/** Guarda os dados do gateway, se nenhuma outra requisição tiver feito isso antes. */
export async function saveGatewayPayment(
  prisma: PrismaClient,
  id: string,
  data: { gatewayPaymentId: string; pixCode: string },
): Promise<void> {
  await prisma.payment.updateMany({ where: { id, ...unconfirmed }, data });
}

/** Marca como `failed` um pagamento ainda não confirmado. Devolve `false` se ele já tinha mudado. */
export async function failUnconfirmedPayment(
  prisma: PrismaClient,
  id: string,
  failureReason: string,
): Promise<boolean> {
  const { count } = await prisma.payment.updateMany({
    where: { id, ...unconfirmed },
    data: { status: "failed", failureReason },
  });
  return count === 1;
}
