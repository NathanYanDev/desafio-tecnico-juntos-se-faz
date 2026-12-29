import { Suspense } from "react";
import { ProductList, ProductListLoading } from "@/components/product-list";
import { parsePage } from "@/lib/page-param";

interface HomePageProps {
  searchParams: Promise<{ pagina?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const page = parsePage((await searchParams).pagina);

  return (
    <>
      <h1 className="mb-12 max-w-2xl text-4xl sm:text-5xl">
        Materiais para quem está começando a programar
      </h1>
      {/* A chave faz a tela de carregamento reaparecer ao trocar de página. */}
      <Suspense key={page} fallback={<ProductListLoading />}>
        <ProductList page={page} />
      </Suspense>
    </>
  );
}
