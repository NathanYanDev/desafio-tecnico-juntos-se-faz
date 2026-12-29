import { z } from "zod";

/** Query das listagens. Use `.extend()` para acrescentar filtros. */
export const paginationSchema = z.object({
  // O teto evita que um número enorme estoure o limite do banco e vire erro 500.
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});
