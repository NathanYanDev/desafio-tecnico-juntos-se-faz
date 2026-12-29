export interface User {
  id: string;
  email: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
}

export type OrderStatus = "pending_payment" | "paid" | "cancelled";

export type PaymentStatus =
  | "pending"
  | "approved"
  | "declined"
  | "failed"
  | "cancelled"
  | "expired";

/** Pedido como aparece no histórico. */
export interface OrderSummary {
  id: string;
  status: OrderStatus;
  amountCents: number;
  createdAt: string;
  product: Pick<Product, "id" | "slug" | "name">;
}

export interface Order extends OrderSummary {
  /** Última tentativa de pagamento. */
  payment: Pick<Payment, "id" | "status" | "pixCode"> | null;
}

export interface Payment {
  id: string;
  orderId: string;
  status: PaymentStatus;
  amountCents: number;
  /** `null` até o gateway confirmar a criação. */
  pixCode: string | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type SimulationAction = "approve" | "decline" | "cancel" | "expire";
