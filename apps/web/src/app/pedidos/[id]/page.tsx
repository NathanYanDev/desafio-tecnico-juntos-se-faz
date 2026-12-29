import type { Metadata } from "next";
import { OrderView } from "@/components/order-view";

export const metadata: Metadata = { title: "Seu pedido" };

interface OrderPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderPage({ params }: OrderPageProps) {
  const { id } = await params;
  // Lida no servidor, a cada visita: é a mesma variável que liga a rota na API.
  const sandboxEnabled = process.env.PAYMENT_SANDBOX_CONTROLS === "true";

  return <OrderView orderId={id} sandboxEnabled={sandboxEnabled} />;
}
