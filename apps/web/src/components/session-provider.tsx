"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/api";
import type { User } from "@/lib/api-types";

interface Session {
  /** `undefined` enquanto não se sabe se há alguém logado. */
  user: User | null | undefined;
  setUser: (user: User | null) => void;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Guarda quem está logado. O cookie de sessão é `httpOnly`, então só a API sabe responder isso.
 *
 * Serve para a interface decidir o que mostrar. Quem protege os dados é a API.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>();

  useEffect(() => {
    const controller = new AbortController();
    getCurrentUser(controller.signal).then(setUser, () => {
      if (!controller.signal.aborted) setUser(null);
    });
    return () => controller.abort();
  }, []);

  return <SessionContext value={{ user, setUser }}>{children}</SessionContext>;
}

/** Devolve quem está logado e a função que atualiza isso depois do login e da saída. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession precisa estar dentro de SessionProvider");
  return session;
}
