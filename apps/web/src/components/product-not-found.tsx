import Link from "next/link";

/** Mensagem das páginas que dependem de um produto que não existe ou saiu de venda. */
export function ProductNotFound() {
  return (
    <>
      <h1 className="text-4xl">Material não encontrado</h1>
      <p className="mt-4">
        Ele não existe ou não está mais à venda.{" "}
        <Link href="/" className="text-pen underline">
          Veja todos os materiais
        </Link>
        .
      </p>
    </>
  );
}
