import type { OrderStatus } from "./api-types";

/** Texto e cores de cada status de pedido. As cores são as mesmas da tela do pedido. */
export const orderStatuses: Record<OrderStatus, { label: string; filter: string; colors: string }> =
  {
    pending_payment: {
      label: "Aguardando pagamento",
      filter: "Aguardando pagamento",
      colors: "bg-marker text-ink",
    },
    paid: { label: "Pago", filter: "Pagos", colors: "bg-board text-white" },
    cancelled: { label: "Cancelado", filter: "Cancelados", colors: "bg-ink text-white" },
  };

/** Lê o filtro de status da URL. Um valor ausente ou inválido vale como todos os pedidos. */
export function parseOrderStatus(value: string | string[] | undefined): OrderStatus | undefined {
  return typeof value === "string" && Object.hasOwn(orderStatuses, value)
    ? (value as OrderStatus)
    : undefined;
}
