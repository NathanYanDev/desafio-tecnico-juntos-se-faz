import type { PaymentStatus } from "../generated/prisma/client.js";

/**
 * Diz se um pagamento pode passar de `from` para `to`.
 *
 * Só `pending` muda; os demais status são finais. Quem chama trata antes a repetição do mesmo status,
 * que não é uma transição.
 */
export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return from === "pending" && to !== "pending";
}
