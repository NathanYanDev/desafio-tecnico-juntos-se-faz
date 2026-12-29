import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFoundPage() {
  return (
    <>
      <h1 className="text-4xl">Página não encontrada</h1>
      <p className="mt-4">
        Confira o endereço ou{" "}
        <Link href="/" className="text-pen underline">
          veja todos os materiais
        </Link>
        .
      </p>
    </>
  );
}
