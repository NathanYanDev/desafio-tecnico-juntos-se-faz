import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createPrismaClient } from "../src/db/create-prisma-client.js";
import { testDatabaseUrl } from "./helpers/database.js";

function migrate(): void {
  try {
    execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
    throw new Error(
      `Falha ao preparar o banco de testes. O PostgreSQL está no ar? (docker compose up -d --wait)\n${stdout}${stderr}`,
      { cause: error },
    );
  }
}

/** Recria o banco de testes com as migrations reais, as mesmas que rodam no deploy. */
export default async function setup(): Promise<void> {
  // Trava de segurança: o esquema é apagado logo abaixo.
  if (!new URL(testDatabaseUrl).pathname.endsWith("_test")) {
    throw new Error("O nome do banco de testes precisa terminar em _test");
  }

  // A primeira passada cria o banco se ele não existir; a segunda aplica tudo do zero.
  migrate();
  const prisma = createPrismaClient(testDatabaseUrl);
  try {
    await prisma.$executeRaw`DROP SCHEMA public CASCADE`;
    await prisma.$executeRaw`CREATE SCHEMA public`;
  } finally {
    await prisma.$disconnect();
  }
  migrate();
}
