import { Router } from "express";
import { z } from "zod";
import { requireUser } from "../auth/session-cookie.js";
import { OrderStatus, type PrismaClient } from "../generated/prisma/client.js";
import { emailSchema } from "../http/email-schema.js";
import { paginationSchema } from "../http/pagination-schema.js";
import { validateBody, validateRequest } from "../http/validate-request.js";
import { createOrder, getOrder, listOrders } from "./orders.service.js";

// O Zod descarta campos fora do schema: `price` ou `status` enviados pelo navegador não têm efeito.
const createOrderSchema = z.object({
  productId: z.uuid("Produto inválido"),
  customerName: z
    .string("Informe o nome")
    .trim()
    .min(1, "Informe o nome")
    .max(120, "O nome pode ter no máximo 120 caracteres")
    // O PostgreSQL recusa o caractere nulo, e a resposta seria 500. Os demais caracteres de controle
    // também não fazem parte de um nome.
    .regex(/^\P{Cc}*$/u, "O nome tem caracteres inválidos"),
  customerEmail: emailSchema,
});

const orderParamsSchema = z.object({ id: z.uuid("ID inválido") });

const listQuerySchema = paginationSchema.extend({ status: z.enum(OrderStatus).optional() });

/** Rotas de pedidos. Todas exigem login. */
export function createOrdersRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post("/", async (req, res) => {
    const user = await requireUser(prisma, req);
    const input = validateBody(createOrderSchema, req.body);
    res.status(201).json(await createOrder(prisma, user.id, input));
  });

  router.get("/", async (req, res) => {
    const user = await requireUser(prisma, req);
    const query = validateRequest(listQuerySchema, req.query);
    res.json(await listOrders(prisma, user.id, query));
  });

  router.get("/:id", async (req, res) => {
    const user = await requireUser(prisma, req);
    const { id } = validateRequest(orderParamsSchema, req.params);
    res.json(await getOrder(prisma, user.id, id));
  });

  return router;
}
