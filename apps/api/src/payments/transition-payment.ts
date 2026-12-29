import type { OrderStatus, PaymentStatus, PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import { canTransition } from "./can-transition.js";
import {
  getPaymentById,
  lockOrder,
  updatePendingOrder,
  updatePendingPayment,
  type PaymentRecord,
} from "./payments.repository.js";

// Os status que não estão aqui mantêm o pedido aguardando pagamento, para permitir nova tentativa.
const orderStatusByPaymentStatus: Partial<Record<PaymentStatus, OrderStatus>> = {
  approved: "paid",
  cancelled: "cancelled",
};

/**
 * Diz se ainda é preciso mudar o status. Devolve `false` se o pagamento já está nele, porque repetir
 * uma ação não tem efeito.
 *
 * @throws {AppError} 409 `payment_already_final`, se o pagamento terminou em outro status.
 */
export function needsTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return false;
  if (!canTransition(from, to)) {
    throw new AppError(409, "payment_already_final", "Este pagamento já foi encerrado.");
  }
  return true;
}

/**
 * Leva um pagamento pendente a um status final e atualiza o pedido na mesma transação.
 *
 * @throws {AppError} 409 `payment_already_final`, se o pagamento terminou em outro status.
 */
export async function transitionPayment(
  prisma: PrismaClient,
  { id, orderId }: { id: string; orderId: string },
  to: PaymentStatus,
): Promise<PaymentRecord> {
  return prisma.$transaction(async (tx) => {
    // Mesma ordem da criação: pedido e depois pagamento. Em ordens opostas, uma transação poderia
    // ficar esperando a outra (deadlock).
    await lockOrder(tx, orderId);
    const current = await getPaymentById(tx, id);
    if (!needsTransition(current.status, to)) return current;

    // A trava já evita a corrida entre transições. A condição no UPDATE mantém a regra mesmo que
    // algum código futuro mude o pagamento sem travar o pedido.
    if (!(await updatePendingPayment(tx, id, to))) {
      throw new Error("O pagamento deixou de estar pendente durante a transição");
    }

    const orderStatus = orderStatusByPaymentStatus[to];
    if (orderStatus && !(await updatePendingOrder(tx, orderId, orderStatus))) {
      // O erro desfaz também a mudança do pagamento: os dois mudam juntos ou nenhum muda.
      throw new Error("O pedido não estava aguardando pagamento durante a transição");
    }

    return getPaymentById(tx, id);
  });
}
