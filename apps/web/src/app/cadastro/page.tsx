import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "@/components/account-form";
import { getAccountHref, parseReturnPath } from "@/lib/return-path";

export const metadata: Metadata = { title: "Criar conta" };

interface RegisterPageProps {
  searchParams: Promise<{ voltar?: string | string[] }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const returnPath = parseReturnPath((await searchParams).voltar);

  return (
    <>
      <h1 className="text-4xl">Criar conta</h1>
      <p className="mt-4">
        Já tem conta?{" "}
        {/* `replace` deixa só uma destas telas no histórico, para o botão voltar não passar por elas. */}
        <Link replace href={getAccountHref("/entrar", returnPath)} className="text-pen underline">
          Entre
        </Link>
        .
      </p>
      <AccountForm mode="register" returnPath={returnPath} />
    </>
  );
}
