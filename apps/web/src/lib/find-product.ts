import { notFound } from "next/navigation";
import { cache } from "react";
import { ApiError, getProduct } from "./api";

/**
 * Busca um produto para uma página do servidor. Se ele não existir, mostra a tela de não encontrado.
 *
 * O título e o conteúdo da página usam o mesmo produto. O cache evita buscá-lo duas vezes por visita.
 */
export const findProduct = cache(async (id: string) => {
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
