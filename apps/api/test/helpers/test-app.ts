import { randomUUID } from "node:crypto";
import type { Express } from "express";
import { pino } from "pino";
import request from "supertest";
import { createApp, type AppOptions } from "../../src/app.js";
import { createPrismaClient } from "../../src/db/create-prisma-client.js";
import { HttpPaymentGateway } from "../../src/gateway/http-payment-gateway.js";
import { testDatabaseUrl } from "./database.js";

/** Cliente do banco de testes. Só abre conexão quando um teste faz a primeira consulta. */
export const prisma = createPrismaClient(testDatabaseUrl);

export const webOrigin = "http://localhost:3000";

/** Segredo com que os testes assinam os eventos do webhook. */
export const webhookSecret = "segredo-de-teste-do-webhook";

// Endereço sem servidor: só os testes de pagamento informam um gateway que responde.
const offlineGateway = new HttpPaymentGateway({
  baseUrl: "http://127.0.0.1:1",
  token: "token",
  timeoutMs: 1000,
});

/** Cria a API ligada ao banco de testes e sem logs. */
export function createTestApp(options: Partial<AppOptions> = {}) {
  return createApp({
    prisma,
    webOrigin,
    gateway: offlineGateway,
    paymentWebhookSecret: webhookSecret,
    logger: pino({ level: "silent" }),
    // Os testes cadastram muitas pessoas a partir do mesmo IP.
    authRequestsPerMinute: 1000,
    ...options,
  });
}

/** Esvazia todas as tabelas, para o teste não depender do que outros gravaram. */
export async function clearDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE users, sessions, products, orders, payments`;
}

/** Grava um produto ativo de R$ 39,90. Informe só o que importa para o teste. */
export function createProduct(
  data: { name?: string; priceCents?: number; active?: boolean } = {},
) {
  return prisma.product.create({
    data: {
      slug: randomUUID(),
      name: "E-book",
      description: "Descrição",
      priceCents: 3990,
      ...data,
    },
  });
}

/** Cadastra um usuário e devolve um cliente HTTP que guarda o cookie de sessão dele. */
export async function createLoggedInAgent(app: Express, email: string) {
  const agent = request.agent(app);
  await agent.post("/auth/register").send({ email, password: "senha-de-teste" }).expect(201);
  return agent;
}
