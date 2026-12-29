const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata um valor em centavos, como `R$ 39,90`. */
export function formatPrice(cents: number): string {
  return brl.format(cents / 100);
}

const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });

/** Formata uma data da API no fuso de quem vê, como `29 de dezembro de 2026`. */
export function formatDate(isoDate: string): string {
  return longDate.format(new Date(isoDate));
}
