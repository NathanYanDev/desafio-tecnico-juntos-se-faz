import { createPayment } from "./api";
import type { Payment } from "./api-types";

const storageKey = (orderId: string) => `pix:${orderId}`;

/**
 * Pede o Pix de um pedido, com uma `Idempotency-Key` guardada no navegador.
 *
 * A chave é gravada antes da chamada e reutilizada enquanto a tentativa não terminar. Assim, repetir
 * depois de um timeout ou de recarregar a página retoma o mesmo pagamento.
 */
export async function requestPix(orderId: string): Promise<Payment> {
  const storedKey = localStorage.getItem(storageKey(orderId));
  const payment = await createPayment(orderId, storedKey ?? createKey(orderId));

  // A chave guardada era de uma tentativa que já terminou sem pagar. Só agora vale criar outra.
  if (["declined", "failed", "expired"].includes(payment.status)) {
    return createPayment(orderId, createKey(orderId));
  }
  return payment;
}

function createKey(orderId: string): string {
  const key = crypto.randomUUID();
  localStorage.setItem(storageKey(orderId), key);
  return key;
}
