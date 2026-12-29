import express, { Router } from "express";
import { z } from "zod";
import type { PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import { validateBody } from "../http/validate-request.js";
import { applyPaymentEvent } from "./payments.service.js";
import { isValidSignature } from "./webhook-signature.js";

// Formato definido por este projeto: a página do gateway não descreve eventos nem assinatura.
const eventSchema = z.object({
  gatewayPaymentId: z.string().min(1).max(100),
  status: z.enum(["approved", "declined", "failed", "cancelled", "expired"]),
});

/**
 * Rota que recebe eventos de pagamento. No lugar da sessão, a assinatura prova quem enviou.
 *
 * Deve ser registrada antes do `express.json`, que consumiria o corpo original.
 */
export function createWebhookRouter(prisma: PrismaClient, secret: string): Router {
  const router = Router();

  router.post(
    "/payments",
    express.raw({ type: "application/json", limit: "10kb" }),
    async (req, res) => {
      // Sem corpo, ou com outro Content-Type, o express.raw não produz um Buffer.
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!isValidSignature(secret, rawBody, req.get("X-Webhook-Signature") ?? "")) {
        throw new AppError(401, "invalid_signature", "Assinatura ausente ou inválida.");
      }

      // A assinatura não tem data. Reenviar um evento antigo não faz diferença, porque um pagamento
      // encerrado não muda mais.
      const event = validateBody(eventSchema, parseJson(rawBody));
      await applyPaymentEvent(prisma, event.gatewayPaymentId, event.status);
      res.json({ received: true });
    },
  );

  return router;
}

function parseJson(rawBody: Buffer): unknown {
  try {
    return JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new AppError(400, "invalid_json", "O corpo da requisição não é um JSON válido.");
  }
}
