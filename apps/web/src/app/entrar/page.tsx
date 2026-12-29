import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "@/components/account-form";
import { getAccountHref, parseReturnPath } from "@/lib/return-path";

export const metadata: Metadata = { title: "Entrar" };

interface LoginPageProps {
  searchParams: Promise<{ voltar?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const returnPath = parseReturnPath((await searchParams).voltar);

  return (
    <>
      <h1 className="text-4xl">Entrar</h1>
      <p className="mt-4">
        Ainda não tem conta?{" "}
        {/* `replace` deixa só uma destas telas no histórico, para o botão voltar não passar por elas. */}
        <Link replace href={getAccountHref("/cadastro", returnPath)} className="text-pen underline">
          Crie uma
        </Link>
        .
      </p>
      <AccountForm mode="login" returnPath={returnPath} />
    </>
  );
}
