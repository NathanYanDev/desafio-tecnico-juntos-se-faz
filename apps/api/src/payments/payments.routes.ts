import { Router } from "express";
import { z } from "zod";
import { requireUser } from "../auth/session-cookie.js";
import type { PaymentGateway } from "../gateway/payment-gateway.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import { validateRequest } from "../http/validate-request.js";
import { createPayment, getPayment } from "./payments.service.js";

// UUIDs em maiúsculas e minúsculas são o mesmo valor. O banco devolve em minúsculas, e o serviço compara
// textos: sem converter, a chave repetida pareceria ser de outro pedido.
const idParamsSchema = z.object({ id: z.uuid("ID inválido").toLowerCase() });

const idempotencySchema = z.object({
  "Idempotency-Key": z.uuid("Envie um UUID no header Idempotency-Key").toLowerCase(),
});

/** Rotas de pagamentos. Todas exigem login. */
export function createPaymentsRouter(prisma: PrismaClient, gateway: PaymentGateway): Router {
  const router = Router();

  router.post("/orders/:id/payments", async (req, res) => {
    const user = await requireUser(prisma, req);
    const { id } = validateRequest(idParamsSchema, req.params);
    const headers = validateRequest(idempotencySchema, {
      "Idempotency-Key": req.get("Idempotency-Key"),
    });

    const { payment, created } = await createPayment(
      prisma,
      gateway,
      user.id,
      id,
      headers["Idempotency-Key"],
    );
    res.status(created ? 201 : 200).json(payment);
  });

  router.get("/payments/:id", async (req, res) => {
    const user = await requireUser(prisma, req);
    const { id } = validateRequest(idParamsSchema, req.params);
    res.json(await getPayment(prisma, user.id, id));
  });

  return router;
}
