import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/components/session-provider";
import { ApiError, getOrder } from "./api";
import type { Order } from "./api-types";

const pollIntervalMs = 3000;

/**
 * Carrega um pedido e o mantém atualizado enquanto o pagamento estiver pendente.
 *
 * A consulta periódica para quando o pagamento termina, durante uma ação e ao sair da tela.
 */
export function useOrder(orderId: string) {
  const { user, setUser } = useSession();
  const [order, setOrder] = useState<Order>();
  const [loadError, setLoadError] = useState<ApiError>();
  const [actionError, setActionError] = useState<ApiError>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setOrder(await getOrder(orderId, signal));
        setLoadError(undefined);
      } catch (error) {
        if (signal?.aborted) return;
        if (!(error instanceof ApiError)) throw error;
        // A sessão expirou: esquecer a pessoa leva ao login.
        if (error.code === "unauthenticated") setUser(null);
        setLoadError(error);
      }
    },
    [orderId, setUser],
  );

  const isLoggedIn = Boolean(user);
  useEffect(() => {
    if (!isLoggedIn) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [isLoggedIn, load]);

  const isPolling = isLoggedIn && !busy && order?.payment?.status === "pending";
  useEffect(() => {
    if (!isPolling) return;
    const controller = new AbortController();
    const timer = setInterval(() => void load(controller.signal), pollIntervalMs);
    // Cancelar a consulta em andamento evita que uma resposta antiga substitua uma mais nova.
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [isPolling, load]);

  /** Executa uma ação sobre o pagamento e recarrega o pedido, tenha ela dado certo ou não. */
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setActionError(undefined);
    try {
      await action();
    } catch (error) {
      // Uma falha do navegador, como não conseguir criar a chave fora de HTTPS, também precisa de aviso.
      // O console guarda o motivo, que a tela não explica.
      if (!(error instanceof ApiError)) console.error(error);
      setActionError(error instanceof ApiError ? error : new ApiError("browser_error"));
    } finally {
      await load();
      setBusy(false);
    }
  }

  return { order, loadError, actionError, busy, load, run };
}
