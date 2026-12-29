import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

/**
 * Cria um cliente Prisma ligado ao PostgreSQL da URL informada.
 *
 * Quem cria o cliente deve chamar `$disconnect()` ao terminar, para fechar as conexões.
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
}
