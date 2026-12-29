import Link from "next/link";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  /** Monta o endereço de uma página, para a tela manter os próprios filtros. */
  getHref: (page: number) => string;
}

/** Links para a página anterior e a próxima. Não aparece quando tudo cabe em uma página. */
export function Pagination({ page, pageSize, total, getHref }: PaginationProps) {
  const lastPage = Math.ceil(total / pageSize);
  if (lastPage <= 1) return null;

  return (
    <nav aria-label="Páginas" className="mt-12 flex items-center gap-6">
      {page > 1 && (
        <Link href={getHref(page - 1)} className="text-pen underline">
          Anterior
        </Link>
      )}
      <span>
        Página {page} de {lastPage}
      </span>
      {page < lastPage && (
        <Link href={getHref(page + 1)} className="text-pen underline">
          Próxima
        </Link>
      )}
    </nav>
  );
}
