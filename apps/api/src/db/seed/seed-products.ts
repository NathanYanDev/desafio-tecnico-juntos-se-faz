import type { PrismaClient } from "../../generated/prisma/client.js";

export interface SeedProduct {
  /** Identifica o produto entre execuções. Trocar o slug cria outro produto. */
  slug: string;
  name: string;
  description: string;
  priceCents: number;
}

/**
 * Grava os produtos, atualizando os que já existem com o mesmo slug.
 *
 * Não apaga nada: produtos fora da lista podem ter pedidos. `active` também não é alterado, para o
 * seed não reativar um produto retirado da loja.
 */
export async function seedProducts(
  prisma: PrismaClient,
  products: readonly SeedProduct[],
): Promise<void> {
  // Em transação: se um produto for inválido, o catálogo não fica pela metade.
  await prisma.$transaction(
    products.map(({ slug, name, description, priceCents }) =>
      prisma.product.upsert({
        where: { slug },
        create: { slug, name, description, priceCents },
        update: { name, description, priceCents },
      }),
    ),
  );
}
