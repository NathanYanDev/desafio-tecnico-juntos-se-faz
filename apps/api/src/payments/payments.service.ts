import { expectedStatusByAction } from "../gateway/action-status.js";
import { PaymentGatewayError } from "../gateway/errors.js";
import type { PaymentGateway, SimulationAction } from "../gateway/payment-gateway.js";
import { Prisma, type PaymentStatus, type PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import {
  failUnconfirmedPayment,
  findOrderToPay,
  findPaymentByGatewayId,
  findPaymentByKey,
  findPendingPayment,
  findUserPayment,
  getPaymentById,
  insertPayment,
  lockOrder,
  saveGatewayPayment,
  type PaymentRecord,
} from "./payments.repository.js";
import { needsTransition, transitionPayment } from "./transition-payment.js";

/**
 * Cria o pagamento Pix de um pedido, ou devolve o que já foi criado com a mesma chave.
 *
 * O pagamento é gravado antes da chamada ao gateway. Se o resultado dela for desconhecido, ele fica
 * `pending`, e repetir a chave chama o gateway de novo.
 *
 * @returns O pagamento e `created`, que é `false` quando a chave é repetida.
 * @throws {AppError} 404 `order_not_found`.
 * @throws {AppError} 409 `idempotency_key_reused`, `order_not_payable` ou `payment_pending`.
 * @throws {AppError} 502 `gateway_unavailable` ou `payment_failed`; 504 `gateway_timeout`.
 */
export async function createPayment(
  prisma: PrismaClient,
  gateway: PaymentGateway,
  userId: string,
  orderId: string,
  idempotencyKey: string,
) {
  const { payment, created } = await reservePayment(prisma, userId, orderId, idempotencyKey);

  // Fora da transação: uma espera pelo gateway não pode manter o pedido travado.
  if (payment.status === "pending" && payment.gatewayPaymentId === null) {
    await sendToGateway(prisma, gateway, payment);
  }

  // Relido do banco porque outra requisição com a mesma chave pode ter gravado primeiro.
  return { payment: toPublicPayment(await getPaymentById(prisma, payment.id)), created };
}

/**
 * Devolve um pagamento do usuário como está no banco. O gateway não é consultado, porque não guarda
 * estado e responderia sempre `pending`.
 *
 * @throws {AppError} 404 `payment_not_found`. Vale também para o pagamento de outra pessoa.
 */
export async function getPayment(prisma: PrismaClient, userId: string, id: string) {
  const payment = await findUserPayment(prisma, userId, id);
  if (!payment) throw new AppError(404, "payment_not_found", "Pagamento não encontrado.");
  return toPublicPayment(payment);
}

/**
 * Simula o desfecho de um pagamento no gateway e aplica o status que ele devolver.
 *
 * Se a chamada falhar, o pagamento não muda: a falha é da simulação, não do pagamento.
 *
 * @throws {AppError} 404 `payment_not_found`.
 * @throws {AppError} 409 `payment_already_final` ou `payment_not_confirmed`.
 * @throws {AppError} 502 `gateway_unavailable` ou `simulation_failed`; 504 `gateway_timeout`.
 */
export async function simulatePayment(
  prisma: PrismaClient,
  gateway: PaymentGateway,
  userId: string,
  id: string,
  action: SimulationAction,
) {
  const payment = await findUserPayment(prisma, userId, id);
  if (!payment) throw new AppError(404, "payment_not_found", "Pagamento não encontrado.");

  // O gateway aceitaria a ação em qualquer estado, então a conferência vem antes de chamá-lo.
  if (!needsTransition(payment.status, expectedStatusByAction[action])) {
    return toPublicPayment(payment);
  }
  if (payment.gatewayPaymentId === null) {
    throw new AppError(
      409,
      "payment_not_confirmed",
      "O gateway ainda não confirmou este pagamento. Repita a criação com a mesma chave.",
    );
  }

  const status = await callSimulation(gateway, payment.gatewayPaymentId, action);
  return toPublicPayment(await transitionPayment(prisma, payment, status));
}

/**
 * Aplica o status informado por um evento do webhook. Repetir o evento não tem efeito.
 *
 * @throws {AppError} 404 `payment_not_found` ou 409 `payment_already_final`.
 */
export async function applyPaymentEvent(
  prisma: PrismaClient,
  gatewayPaymentId: string,
  status: PaymentStatus,
): Promise<void> {
  const payment = await findPaymentByGatewayId(prisma, gatewayPaymentId);
  if (!payment) throw new AppError(404, "payment_not_found", "Pagamento não encontrado.");
  await transitionPayment(prisma, payment, status);
}

async function callSimulation(
  gateway: PaymentGateway,
  gatewayPaymentId: string,
  action: SimulationAction,
) {
  try {
    return await gateway.simulate(gatewayPaymentId, action);
  } catch (error) {
    if (!(error instanceof PaymentGatewayError)) throw error;
    throw (
      unknownResultError(error) ??
      withCause(
        new AppError(502, "simulation_failed", "O gateway não aceitou a simulação."),
        error,
      )
    );
  }
}

/** Encontra o pagamento da chave ou grava um novo, com o pedido travado. */
async function reservePayment(
  prisma: PrismaClient,
  userId: string,
  orderId: string,
  idempotencyKey: string,
): Promise<{ payment: PaymentRecord; created: boolean }> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Sem a trava, o pedido poderia ser pago entre a leitura do status e a gravação abaixo.
      await lockOrder(tx, orderId);
      const order = await findOrderToPay(tx, userId, orderId);
      if (!order) throw new AppError(404, "order_not_found", "Pedido não encontrado.");

      // Antes do status do pedido: repetir a chave de um pedido já pago devolve o pagamento dele.
      const existing = await findPaymentByKey(tx, idempotencyKey);
      if (existing) {
        if (existing.orderId !== orderId) throw keyReusedError();
        return { payment: existing, created: false };
      }

      if (order.status !== "pending_payment") {
        throw new AppError(409, "order_not_payable", "Este pedido já foi pago ou cancelado.");
      }

      const pending = await findPendingPayment(tx, orderId);
      if (pending) {
        throw new AppError(
          409,
          "payment_pending",
          "Este pedido já tem um pagamento pendente.",
          undefined,
          pending.id,
        );
      }

      const payment = await insertPayment(tx, {
        orderId,
        idempotencyKey,
        amountCents: order.amountCents,
      });
      return { payment, created: true };
    });
  } catch (error) {
    // A trava é por pedido. Sobra um caso para o índice único: a mesma chave, ao mesmo tempo, em
    // dois pedidos.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw keyReusedError();
    }
    throw error;
  }
}

async function sendToGateway(
  prisma: PrismaClient,
  gateway: PaymentGateway,
  payment: PaymentRecord,
): Promise<void> {
  try {
    const confirmed = await gateway.createPixPayment({
      amountInCents: payment.amountCents,
      reference: payment.id,
    });
    await saveGatewayPayment(prisma, payment.id, confirmed);
  } catch (error) {
    if (!(error instanceof PaymentGatewayError)) throw error;

    // Resultado desconhecido: a cobrança pode existir, então o pagamento continua pendente.
    const unknownResult = unknownResultError(error);
    if (unknownResult) throw unknownResult;

    const reason = error.httpStatus ? `${error.reason}:${error.httpStatus}` : error.reason;
    if (await failUnconfirmedPayment(prisma, payment.id, reason)) {
      throw withCause(
        new AppError(502, "payment_failed", "Não foi possível gerar o Pix."),
        error,
      );
    }
  }
}

/** Erro para quando não dá para saber se o gateway atendeu ao pedido. `null` nos demais casos. */
function unknownResultError(error: PaymentGatewayError): AppError | null {
  if (error.reason === "timeout") {
    return withCause(
      new AppError(504, "gateway_timeout", "O pagamento demorou a responder. Tente de novo."),
      error,
    );
  }
  if (error.reason === "unavailable") {
    return withCause(
      new AppError(502, "gateway_unavailable", "Pagamento indisponível. Tente de novo."),
      error,
    );
  }
  return null;
}

/** Guarda a falha do gateway no erro que vai ao cliente. O log tira dela o motivo. */
function withCause(error: AppError, cause: PaymentGatewayError): AppError {
  error.cause = cause;
  return error;
}

function keyReusedError(): AppError {
  return new AppError(
    409,
    "idempotency_key_reused",
    "Esta Idempotency-Key já foi usada em outro pedido.",
  );
}

/** Pagamento como a API o mostra, sem o ID do gateway. */
function toPublicPayment({ gatewayPaymentId: _hidden, ...payment }: PaymentRecord) {
  return payment;
}
