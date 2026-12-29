import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductCover } from "@/components/product-cover";
import { ApiError, getProduct } from "@/lib/api";
import { formatPrice } from "@/lib/format";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

// O título e a página usam o mesmo produto. O cache evita buscá-lo duas vezes por visita.
const findProduct = cache(async (id: string) => {
  try {
    return await getProduct(id);
  } catch (error) {
    // `invalid_request` é um ID que nem tem o formato certo: para quem visita, também não existe.
    if (error instanceof ApiError && ["product_not_found", "invalid_request"].includes(error.code)) {
      notFound();
    }
    throw error;
  }
});

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { name, description } = await findProduct((await params).id);
  return { title: name, description };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const product = await findProduct((await params).id);

  return (
    <div className="grid gap-10 sm:grid-cols-2 sm:gap-16">
      <div className="flex items-end self-start border-b-8 border-ink">
        <ProductCover slug={product.slug} className="w-3/5 sm:w-4/5" />
      </div>
      <div>
        <h1 className="text-4xl sm:text-5xl">{product.name}</h1>
        <p className="mt-6 max-w-prose">{product.description}</p>
        <p className="mt-8 font-display text-3xl font-bold">{formatPrice(product.priceCents)}</p>
        <Link href={`/checkout/${product.id}`} className="button mt-6">
          Comprar com Pix
        </Link>
      </div>
    </div>
  );
}
