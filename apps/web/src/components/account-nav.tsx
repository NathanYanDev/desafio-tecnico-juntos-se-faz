"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import { logout } from "@/lib/api";
import { getAccountHref } from "@/lib/return-path";
import { useSession } from "./session-provider";

/** Parte do cabeçalho que muda com o login. */
export function AccountNav() {
  const { user, setUser, error } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  // Enquanto não se sabe, nada aparece: mostrar "Entrar" a quem já entrou seria pior.
  if (user === undefined && !error) return null;

  // Se a consulta falhou, o login continua ao alcance de quem precisar dele.
  if (!user) {
    const isAccountPage = pathname === "/entrar" || pathname === "/cadastro";
    return (
      <Link
        href={getAccountHref("/entrar", isAccountPage ? "/" : pathname)}
        className="text-pen underline"
      >
        Entrar
      </Link>
    );
  }

  async function handleLogout() {
    setFailed(false);
    try {
      await logout();
      // Juntas em uma transição, as duas mudanças aparecem ao mesmo tempo. Separadas, uma tela que
      // exige login veria a pessoa sair antes da troca de página e a levaria ao login.
      startTransition(() => {
        router.push("/");
        setUser(null);
      });
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-6">
      {failed && <span role="alert">Não foi possível sair. Tente de novo.</span>}
      <Link href="/pedidos" className="text-pen underline">
        Pedidos
      </Link>
      <button type="button" onClick={handleLogout} className="cursor-pointer text-pen underline">
        Sair
      </button>
    </div>
  );
}
