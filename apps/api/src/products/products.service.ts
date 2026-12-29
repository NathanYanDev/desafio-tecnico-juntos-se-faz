import type { PrismaClient } from "../generated/prisma/client.js";
import { countActiveProducts, findActiveProducts } from "./products.repository.js";

/** Lista uma página de produtos ativos. Uma página além da última vem vazia. */
export async function listProducts(prisma: PrismaClient, page: number, pageSize: number) {
  const items = await findActiveProducts(prisma, (page - 1) * pageSize, pageSize);
  const total = await countActiveProducts(prisma);
  return { items, page, pageSize, total };
}

// TODO(nathan): produto por ID. Se ele não existir ou estiver inativo, lance um AppError 404.
