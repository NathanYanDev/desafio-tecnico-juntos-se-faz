import type { Metadata } from "next";
import Link from "next/link";
import { ProductCover } from "@/components/product-cover";
import { findProduct } from "@/lib/find-product";
import { formatPrice } from "@/lib/format";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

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
