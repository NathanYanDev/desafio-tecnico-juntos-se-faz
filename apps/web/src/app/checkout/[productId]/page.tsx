import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";
import { PurchaseSummary } from "@/components/purchase-summary";
import { findProduct } from "@/lib/find-product";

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
          <PurchaseSummary
            slug={product.slug}
            name={product.name}
            amountCents={product.priceCents}
          />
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
