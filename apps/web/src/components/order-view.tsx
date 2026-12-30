"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { simulatePayment, type ApiError } from "@/lib/api";
import type { Order } from "@/lib/api-types";
import { requestPix } from "@/lib/request-pix";
import { useOrder } from "@/lib/use-order";
import { useRequiredUser } from "@/lib/use-required-user";
import { PaymentStatus } from "./payment-status";
import { PixCode } from "./pix-code";
import { PurchaseSummary } from "./purchase-summary";
import { SandboxPanel } from "./sandbox-panel";
import { SessionError } from "./session-error";
import { useSession } from "./session-provider";

interface OrderViewProps {
  orderId: string;
  /** Mostra os controles que simulam a resposta do banco. */
  sandboxEnabled: boolean;
}

/** Tela de um pedido: gera o Pix, acompanha o pagamento e permite nova tentativa. */
export function OrderView({ orderId, sandboxEnabled }: OrderViewProps) {
  const user = useRequiredUser();
  const { error: sessionError } = useSession();
  const { order, loadError, actionError, busy, load, run } = useOrder(orderId);
  const paymentRef = useRef<HTMLElement>(null);
  const hasActed = useRef(false);

  // O botão usado pode sumir junto com o status antigo. Sem isto, o foco do teclado voltaria ao topo.
  useEffect(() => {
    if (order && !busy && document.activeElement === document.body && hasActed.current) {
      paymentRef.current?.focus();
    }
  }, [busy, order]);

  if (sessionError) {
    return (
      <>
        <h1 className="text-4xl">Seu pedido</h1>
        <SessionError error={sessionError} />
      </>
    );
  }
  // `invalid_request` é um endereço que nem tem o formato de um pedido.
  if (loadError && ["order_not_found", "invalid_request"].includes(loadError.code)) {
    return <OrderNotFound />;
  }
  if (user && loadError && !order) {
    return (
      <div role="alert">
        <h1 className="text-4xl">Não foi possível carregar o pedido</h1>
        <p className="mt-4">{loadError.message}</p>
        <button type="button" onClick={() => void load()} className="button mt-8">
          Tentar de novo
        </button>
      </div>
    );
  }
  if (!user || !order) return <p role="status">Carregando pedido…</p>;

  function handleRequestPix() {
    hasActed.current = true;
    void run(() => requestPix(orderId));
  }

  const { payment, product } = order;
  const errorMessage = getActionMessage(actionError, order);
  const isWaitingPix = payment?.status === "pending" && payment.pixCode === null;

  return (
    <>
      <h1 className="text-4xl">Seu pedido</h1>
      <div className="mt-10 grid gap-10 sm:grid-cols-[2fr_3fr] sm:gap-16">
        <section aria-label="Resumo do pedido">
          <PurchaseSummary
            slug={product.slug}
            name={product.name}
            amountCents={order.amountCents}
          />
        </section>
        <section
          ref={paymentRef}
          tabIndex={-1}
          aria-label="Pagamento"
          className="outline-offset-8"
        >
          {errorMessage && (
            <p role="alert" className="mb-6 border-l-8 border-magenta bg-white p-4">
              {errorMessage}
            </p>
          )}
          {payment && !isWaitingPix ? (
            <PaymentStatus status={payment.status} onRetry={handleRequestPix} retrying={busy} />
          ) : (
            <>
              <h2 className="text-2xl">Pague com Pix</h2>
              <p className="mt-2">
                {isWaitingPix
                  ? "O código ainda não ficou pronto. Tente de novo para continuar de onde parou."
                  : "Gere o código para pagar. O pagamento é simulado e nada será cobrado."}
              </p>
              <button
                type="button"
                onClick={handleRequestPix}
                disabled={busy}
                className="button mt-6"
              >
                {busy ? "Aguarde…" : isWaitingPix ? "Tentar de novo" : "Gerar código Pix"}
              </button>
            </>
          )}
          {payment?.status === "pending" && payment.pixCode && (
            <>
              {loadError && (
                <p className="mt-4">Não foi possível atualizar o status. Tentando de novo…</p>
              )}
              <PixCode code={payment.pixCode} />
              {sandboxEnabled && (
                <SandboxPanel
                  disabled={busy}
                  onSimulate={(action) => {
                    hasActed.current = true;
                    void run(() => simulatePayment(payment.id, action));
                  }}
                />
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function getActionMessage(error: ApiError | undefined, { payment }: Order): string | undefined {
  // Já havia um Pix em andamento e a tela o retomou ao recarregar o pedido: não há o que avisar. Se
  // ele não tem código, só a chave de quem o iniciou poderia continuá-lo.
  if (error?.code === "payment_pending") {
    return payment?.pixCode
      ? undefined
      : "Este Pix foi iniciado em outro navegador e só pode continuar nele. Se preferir, faça um novo pedido.";
  }
  return error?.message;
}

function OrderNotFound() {
  return (
    <>
      <h1 className="text-4xl">Pedido não encontrado</h1>
      <p className="mt-4">
        Ele não existe ou foi feito em outra conta.{" "}
        <Link href="/" className="text-pen underline">
          Veja todos os materiais
        </Link>
        .
      </p>
    </>
  );
}
