import Link from "next/link";
import { listProducts } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { Pagination } from "./pagination";
import { ProductCover } from "./product-cover";

const gridClass = "grid grid-cols-2 gap-y-12 sm:grid-cols-3";
// A borda de baixo é a prateleira. Sem espaço entre as colunas, ela vira uma linha contínua.
const shelfClass = "flex items-end border-b-8 border-ink pr-6 sm:pr-10";

/** Uma página do catálogo, com as capas apoiadas em prateleiras. */
export async function ProductList({ page }: { page: number }) {
  const { items, pageSize, total } = await listProducts(page);

  if (items.length === 0) {
    return (
      <p>
        {page === 1 ? "Nenhum material à venda no momento." : "Não há materiais nesta página."}
      </p>
    );
  }

  return (
    <>
      <ul className={gridClass}>
        {items.map(({ id, slug, name, priceCents }) => (
          // O subgrid dá a mesma altura às capas de uma fileira, a da mais alta, e as alinha embaixo.
          <li key={id} className="group relative row-span-2 grid grid-rows-subgrid gap-y-0">
            <div className={shelfClass}>
              <ProductCover
                slug={slug}
                className="w-full max-w-56 transition-transform group-hover:-translate-y-2"
              />
            </div>
            <div className="mt-4 pr-4">
              <h2 className="text-lg sm:text-xl">
                {/* O ::after estende o link até a capa, sem repetir o link para leitores de tela. */}
                <Link
                  href={`/produtos/${id}`}
                  className="group-hover:underline after:absolute after:inset-0"
                >
                  {name}
                </Link>
              </h2>
              <p className="mt-1">{formatPrice(priceCents)}</p>
            </div>
          </li>
        ))}
      </ul>
      <Pagination page={page} pageSize={pageSize} total={total} getHref={(n) => `/?pagina=${n}`} />
    </>
  );
}

/** Prateleiras vazias, enquanto o catálogo carrega. */
export function ProductListLoading() {
  return (
    <div role="status">
      <span className="sr-only">Carregando materiais</span>
      <div aria-hidden="true" className={gridClass}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index}>
            <div className={`${shelfClass} h-40 sm:h-72`}>
              <div className="h-full w-full max-w-56 animate-pulse bg-ink/10" />
            </div>
            <div className="mt-5 h-5 w-3/4 bg-ink/10" />
          </div>
        ))}
      </div>
    </div>
  );
}
