import { pino } from "pino";
import { createApp, type AppOptions } from "../../src/app.js";
import { createPrismaClient } from "../../src/db/create-prisma-client.js";
import { testDatabaseUrl } from "./database.js";

/** Cliente do banco de testes. Só abre conexão quando um teste faz a primeira consulta. */
export const prisma = createPrismaClient(testDatabaseUrl);

export const webOrigin = "http://localhost:3000";

/** Cria a API ligada ao banco de testes e sem logs. */
export function createTestApp(options: Partial<AppOptions> = {}) {
  return createApp({ prisma, webOrigin, logger: pino({ level: "silent" }), ...options });
}

/** Esvazia todas as tabelas, para o teste não depender do que outros gravaram. */
export async function clearDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE users, sessions, products, orders, payments`;
}
