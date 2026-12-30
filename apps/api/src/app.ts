import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";
import swaggerUi from "swagger-ui-express";
import { createAuthRouter } from "./auth/auth.routes.js";
import { openApiDocument } from "./docs/openapi.js";
import type { PaymentGateway } from "./gateway/payment-gateway.js";
import type { PrismaClient } from "./generated/prisma/client.js";
import { AppError } from "./http/app-error.js";
import { handleError } from "./http/handle-error.js";
import { requestLogger } from "./http/request-logger.js";
import { createOrdersRouter } from "./orders/orders.routes.js";
import { createPaymentsRouter } from "./payments/payments.routes.js";
import { createSandboxRouter } from "./payments/sandbox.routes.js";
import { createWebhookRouter } from "./payments/webhook.routes.js";
import { createProductsRouter } from "./products/products.routes.js";

export interface AppOptions {
  prisma: PrismaClient;
  logger: Logger;
  gateway: PaymentGateway;
  webOrigin: string;
  /** Segredo que assina os eventos do webhook. */
  paymentWebhookSecret: string;
  /** Registra a rota que simula o desfecho de um pagamento. Desligada por padrão. */
  paymentSandboxControls?: boolean;
  /** Quantos proxies ficam entre o visitante e a API. Zero ignora o `X-Forwarded-For`. */
  trustProxyHops?: number;
  /** Limite por IP, somando todas as rotas. */
  requestsPerMinute?: number;
  /** Limite por IP para login e cadastro somados. Mais baixo, para dificultar a descoberta de senhas. */
  authRequestsPerMinute?: number;
}

/** Cria a API sem abrir porta, para os testes e o deploy decidirem como servi-la. */
export function createApp({
  prisma,
  logger,
  gateway,
  webOrigin,
  paymentWebhookSecret,
  paymentSandboxControls = false,
  trustProxyHops = 0,
  requestsPerMinute = 600,
  authRequestsPerMinute = 20,
}: AppOptions): Express {
  const app = express();

  // Com um proxy confiável na frente, como o da hospedagem, cada visitante tem o próprio limite de
  // requisições. Sem um, todos os que chegam pelo site dividem o limite do IP dele.
  app.set("trust proxy", trustProxyHops);

  // Primeiro, para registrar também as requisições recusadas pelos próximos middlewares.
  app.use(requestLogger(logger));
  app.use(helmet());
  app.use(cors({ origin: webOrigin, credentials: true }));

  // Antes do limite, para o monitoramento não ser bloqueado nem gastar a cota de ninguém.
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(limitPerMinute(requestsPerMinute));
  app.use(["/auth/login", "/auth/register"], limitPerMinute(authRequestsPerMinute));
  // Antes do express.json: a assinatura é conferida sobre o corpo original.
  app.use("/webhooks", createWebhookRouter(prisma, paymentWebhookSecret));
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());

  // O endereço do site indica se há HTTPS, requisito do cookie `Secure`.
  app.use("/auth", createAuthRouter(prisma, webOrigin.startsWith("https:")));
  app.use("/products", createProductsRouter(prisma));
  app.use("/orders", createOrdersRouter(prisma));
  // Sem prefixo: as rotas ficam em /orders e em /payments.
  app.use(createPaymentsRouter(prisma, gateway));
  if (paymentSandboxControls) app.use("/sandbox", createSandboxRouter(prisma, gateway));

  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, { customSiteTitle: openApiDocument.info.title }),
  );

  app.use((_req, _res, next) => {
    next(new AppError(404, "route_not_found", "Rota não encontrada."));
  });
  app.use(handleError);

  return app;
}

/** Limita as requisições por IP. Cada chamada cria uma contagem separada. */
function limitPerMinute(limit: number) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, "too_many_requests", "Muitas requisições. Aguarde um minuto."));
    },
  });
}
