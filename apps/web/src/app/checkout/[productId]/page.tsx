import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";
import { ProductCover } from "@/components/product-cover";
import { findProduct } from "@/lib/find-product";
import { formatPrice } from "@/lib/format";

interface CheckoutPageProps {
  params: Promise<{ productId: string }>;
}

export async function generateMetadata({ params }: CheckoutPageProps): Promise<Metadata> {
  const { name } = await findProduct((await params).productId);
  return { title: `Comprar ${name}` };
}

export default async function CheckoutPage({ params }: CheckoutPageProps) {
  const product = await findProduct((await params).productId);

  return (
    <>
      <h1 className="text-4xl">Finalizar compra</h1>
      <div className="mt-10 grid gap-10 sm:grid-cols-[2fr_3fr] sm:gap-16">
        <section aria-labelledby="resumo">
          <h2 id="resumo" className="sr-only">
            Resumo da compra
          </h2>
          <div className="flex items-end gap-5 border-b-8 border-ink">
            <ProductCover slug={product.slug} className="w-24 shrink-0 sm:w-28" />
            <div className="pb-3">
              <p className="font-display text-xl leading-tight font-bold">{product.name}</p>
              <p className="mt-1">{formatPrice(product.priceCents)}</p>
            </div>
          </div>
          <p className="mt-4 text-base">
            O pagamento é simulado com Pix. Nenhum valor será cobrado.
          </p>
        </section>
        <section aria-labelledby="dados" className="max-w-md">
          <h2 id="dados" className="mb-6 text-2xl">
            Seus dados
          </h2>
          <CheckoutForm productId={product.id} />
        </section>
      </div>
    </>
  );
}
