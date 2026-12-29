import { Router } from "express";
import { z } from "zod";
import { requireUser } from "../auth/session-cookie.js";
import type { PaymentGateway } from "../gateway/payment-gateway.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import { validateBody, validateRequest } from "../http/validate-request.js";
import { simulatePayment } from "./payments.service.js";

const paramsSchema = z.object({ id: z.uuid("ID inválido") });
const simulateSchema = z.object({ action: z.enum(["approve", "decline", "cancel", "expire"]) });

/** Rota que simula o desfecho de um pagamento. Só deve ser registrada em demonstração e testes. */
export function createSandboxRouter(prisma: PrismaClient, gateway: PaymentGateway): Router {
  const router = Router();

  router.post("/payments/:id/simulate", async (req, res) => {
    const user = await requireUser(prisma, req);
    const { id } = validateRequest(paramsSchema, req.params);
    const { action } = validateBody(simulateSchema, req.body);
    res.json(await simulatePayment(prisma, gateway, user.id, id, action));
  });

  return router;
}
