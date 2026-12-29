import type { Metadata } from "next";
import { OrderHistory } from "@/components/order-history";
import { parseOrderStatus } from "@/lib/order-status";
import { parsePage } from "@/lib/page-param";

export const metadata: Metadata = { title: "Seus pedidos" };

interface OrdersPageProps {
  searchParams: Promise<{ pagina?: string | string[]; status?: string | string[] }>;
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const { pagina, status } = await searchParams;

  return (
    <>
      <h1 className="text-4xl">Seus pedidos</h1>
      <OrderHistory page={parsePage(pagina)} status={parseOrderStatus(status)} />
    </>
  );
}
