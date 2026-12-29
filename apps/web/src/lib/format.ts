const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata um valor em centavos, como `R$ 39,90`. */
export function formatPrice(cents: number): string {
  return brl.format(cents / 100);
}
