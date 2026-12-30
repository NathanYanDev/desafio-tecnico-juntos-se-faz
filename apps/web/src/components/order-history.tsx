"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ApiError, listOrders } from "@/lib/api";
import type { OrderStatus, OrderSummary, Page } from "@/lib/api-types";
import { formatDate, formatPrice } from "@/lib/format";
import { orderStatuses } from "@/lib/order-status";
import { useRequiredUser } from "@/lib/use-required-user";
import { Pagination } from "./pagination";
import { ProductCover } from "./product-cover";
import { SessionError } from "./session-error";
import { useSession } from "./session-provider";

interface OrderHistoryProps {
  page: number;
  /** Sem valor, mostra os pedidos em qualquer status. */
  status: OrderStatus | undefined;
}

interface Result {
  /** Endereço a que a resposta pertence. */
  href: string;
  orders?: Page<OrderSummary>;
  error?: ApiError;
}

/** Pedidos da pessoa logada, com filtro por status e paginação. Os dois ficam na URL. */
export function OrderHistory({ page, status }: OrderHistoryProps) {
  const user = useRequiredUser();
  const { setUser, error: sessionError } = useSession();
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);

  const href = getHref(status, page);
  const isLoggedIn = Boolean(user);
  useEffect(() => {
    if (!isLoggedIn) return;
    const controller = new AbortController();
    listOrders({ page, ...(status && { status }) }, controller.signal).then(
      (orders) => setResult({ href, orders }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (!(error instanceof ApiError)) throw error;
        // A sessão expirou: esquecer a pessoa leva ao login.
        if (error.code === "unauthenticated") setUser(null);
        setResult({ href, error });
      },
    );
    return () => controller.abort();
  }, [isLoggedIn, page, status, href, attempt, setUser]);

  // Ao trocar de filtro, a resposta anterior deixa de valer antes de a nova chegar.
  const current = user && result?.href === href ? result : undefined;
  const orders = current?.orders;

  // O link de página usado some durante o carregamento. Sem isto, o foco do teclado voltaria ao topo.
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const shownHref = useRef(href);
  useEffect(() => {
    if (!current || shownHref.current === href) return;
    shownHref.current = href;
    if (document.activeElement === document.body) {
      summaryRef.current?.focus({ preventScroll: true });
    }
  }, [current, href]);

  function handleRetry() {
    setResult(undefined);
    setAttempt(attempt + 1);
  }

  if (sessionError) return <SessionError error={sessionError} />;

  return (
    <>
      <nav aria-label="Filtrar por status" className="mt-8">
        <ul className="flex flex-wrap gap-3">
          <FilterLink label="Todos" value={undefined} selected={status} />
          {Object.entries(orderStatuses).map(([value, { filter }]) => (
            <FilterLink
              key={value}
              label={filter}
              value={value as OrderStatus}
              selected={status}
            />
          ))}
        </ul>
      </nav>

      {/* Sempre presente, para o leitor de tela anunciar o carregamento e o resultado do filtro. */}
      <p ref={summaryRef} tabIndex={-1} role="status" className="mt-8">
        {!current && "Carregando pedidos…"}
        {orders && getSummary(orders, status)}
      </p>

      {current?.error && (
        <div role="alert">
          <p>{current.error.message}</p>
          <button type="button" onClick={handleRetry} className="button mt-6">
            Tentar de novo
          </button>
        </div>
      )}

      {orders && orders.items.length > 0 && (
        <>
          <ul className="mt-6 space-y-8">
            {orders.items.map((order) => (
              <OrderItem key={order.id} order={order} />
            ))}
          </ul>
          <Pagination
            page={page}
            pageSize={orders.pageSize}
            total={orders.total}
            getHref={(n) => getHref(status, n)}
          />
        </>
      )}
      {orders?.total === 0 && !status && (
        <Link href="/" className="button mt-6">
          Ver todos os materiais
        </Link>
      )}
      {orders && orders.total > 0 && orders.items.length === 0 && (
        <Link href={getHref(status, 1)} className="mt-6 inline-block text-pen underline">
          Ir para a primeira página
        </Link>
      )}
    </>
  );
}

interface FilterLinkProps {
  label: string;
  value: OrderStatus | undefined;
  selected: OrderStatus | undefined;
}

function FilterLink({ label, value, selected }: FilterLinkProps) {
  const isSelected = value === selected;
  return (
    <li>
      <Link
        href={getHref(value, 1)}
        aria-current={isSelected ? "true" : undefined}
        className={`flex min-h-11 items-center border-2 px-4 ${
          isSelected ? "border-ink bg-ink text-white" : "border-pen bg-white text-pen hover:underline"
        }`}
      >
        {label}
      </Link>
    </li>
  );
}

function OrderItem({ order }: { order: OrderSummary }) {
  const { label, colors } = orderStatuses[order.status];
  return (
    <li className="group relative flex items-end gap-5 border-b-8 border-ink">
      <ProductCover slug={order.product.slug} className="w-20 shrink-0 sm:w-24" />
      <div className="flex grow flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-3">
        <div>
          <h2 className="text-xl">
            {/* O ::after estende o link à linha toda, sem repeti-lo para leitores de tela. */}
            <Link
              href={`/pedidos/${order.id}`}
              className="group-hover:underline after:absolute after:inset-0"
            >
              {order.product.name}
            </Link>
          </h2>
          <p className="mt-1 text-base">
            <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
          </p>
          <p>{formatPrice(order.amountCents)}</p>
        </div>
        <p className={`px-3 py-1 text-base font-bold ${colors}`}>{label}</p>
      </div>
    </li>
  );
}

function getHref(status: OrderStatus | undefined, page: number): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("pagina", String(page));
  return params.size > 0 ? `/pedidos?${params}` : "/pedidos";
}

function getSummary({ items, total }: Page<OrderSummary>, status: OrderStatus | undefined): string {
  if (total === 0) {
    return status ? "Nenhum pedido com este status." : "Você ainda não fez nenhum pedido.";
  }
  if (items.length === 0) return "Não há pedidos nesta página.";
  return total === 1 ? "1 pedido" : `${total} pedidos`;
}
