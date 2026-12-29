import { formatPrice } from "@/lib/format";
import { ProductCover } from "./product-cover";

interface PurchaseSummaryProps {
  slug: string;
  name: string;
  amountCents: number;
}

/** O que está sendo comprado: capa pequena na prateleira, nome e valor. */
export function PurchaseSummary({ slug, name, amountCents }: PurchaseSummaryProps) {
  return (
    <div className="flex items-end gap-5 border-b-8 border-ink">
      <ProductCover slug={slug} className="w-24 shrink-0 sm:w-28" />
      <div className="pb-3">
        <p className="font-display text-xl leading-tight font-bold">{name}</p>
        <p className="mt-1">{formatPrice(amountCents)}</p>
      </div>
    </div>
  );
}
