import { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "../generated/prisma/client.js";
import { validateRequest } from "../http/validate-request.js";
import { listProducts } from "./products.service.js";

const listQuerySchema = z.object({
  // O teto evita que um número enorme estoure o limite do banco e vire erro 500.
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

/** Rotas públicas do catálogo. */
export function createProductsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const { page, pageSize } = validateRequest(listQuerySchema, req.query);
    res.json(await listProducts(prisma, page, pageSize));
  });

  // TODO(nathan): GET /:id. ID que não é UUID responde 400, como os demais params inválidos.

  return router;
}
