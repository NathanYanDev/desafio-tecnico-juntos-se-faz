import type { PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import {
  countActiveProducts,
  findActiveProductById,
  findActiveProducts,
} from "./products.repository.js";

/** Lista uma página de produtos ativos. Uma página além da última vem vazia. */
export async function listProducts(prisma: PrismaClient, page: number, pageSize: number) {
  const items = await findActiveProducts(prisma, (page - 1) * pageSize, pageSize);
  const total = await countActiveProducts(prisma);
  return { items, page, pageSize, total };
}

/**
 * Devolve um produto ativo.
 *
 * @throws {AppError} 404 `product_not_found`. Vale também para produto inativo, para não revelar que
 * ele existe.
 */
export async function getProduct(prisma: PrismaClient, id: string) {
  const product = await findActiveProductById(prisma, id);
  if (!product) throw new AppError(404, "product_not_found", "Produto não encontrado.");
  return product;
}
