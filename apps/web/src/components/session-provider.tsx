"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ApiError, getCurrentUser } from "@/lib/api";
import type { User } from "@/lib/api-types";

interface Session {
  /** `undefined` enquanto não se sabe se há alguém logado. */
  user: User | null | undefined;
  setUser: (user: User | null) => void;
  /** Falha que impediu saber se há alguém logado. Nesse caso, `user` é `undefined`. */
  error: ApiError | undefined;
  /** Pergunta de novo à API quem está logado. */
  retry: () => void;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Guarda quem está logado. O cookie de sessão é `httpOnly`, então só a API sabe responder isso.
 *
 * Serve para a interface decidir o que mostrar. Quem protege os dados é a API.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState<ApiError>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getCurrentUser(controller.signal).then(setUser, (reason: unknown) => {
      if (controller.signal.aborted) return;
      if (!(reason instanceof ApiError)) throw reason;
      // Só esta resposta diz que não há login. Em outra falha, a sessão pode continuar válida.
      if (reason.code === "unauthenticated") setUser(null);
      else setError(reason);
    });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setError(undefined);
    setAttempt(attempt + 1);
  }

  // Quem entra pelo formulário depois da falha já é conhecido, e o erro deixa de valer.
  const currentError = user === undefined ? error : undefined;
  return (
    <SessionContext value={{ user, setUser, error: currentError, retry }}>
      {children}
    </SessionContext>
  );
}

/** Devolve quem está logado e a função que atualiza isso depois do login e da saída. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession precisa estar dentro de SessionProvider");
  return session;
}
