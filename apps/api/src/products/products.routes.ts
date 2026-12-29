import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "../generated/prisma/client.js";
import { paginationSchema } from "../http/pagination-schema.js";
import { validateRequest } from "../http/validate-request.js";
import { getProduct, listProducts } from "./products.service.js";

// Sem isto, o banco recusaria um ID que não é UUID, e a resposta seria 500.
const productParamsSchema = z.object({ id: z.uuid("ID inválido") });

/** Rotas públicas do catálogo. */
export function createProductsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { page, pageSize } = validateRequest(paginationSchema, req.query);
    res.json(await listProducts(prisma, page, pageSize));
  });

  router.get("/:id", async (req, res) => {
    const { id } = validateRequest(productParamsSchema, req.params);
    res.json(await getProduct(prisma, id));
  });

  return router;
}
