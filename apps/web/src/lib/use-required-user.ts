import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/components/session-provider";
import type { User } from "./api-types";
import { getAccountHref } from "./return-path";

/**
 * Leva ao login quem não estiver logado, guardando a tela atual para voltar a ela.
 *
 * @returns A pessoa logada, ou `null` enquanto não se sabe ou durante a ida ao login.
 */
export function useRequiredUser(): User | null {
  const { user } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (user === null) {
      const { pathname, search } = window.location;
      router.replace(getAccountHref("/entrar", pathname + search));
    }
  }, [user, router]);

  return user ?? null;
}
