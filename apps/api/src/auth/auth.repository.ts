import type { PrismaClient } from "../generated/prisma/client.js";

/** Grava um usuário. Falha com o erro `P2002` do Prisma se o e-mail já existir. */
export function createUser(prisma: PrismaClient, email: string, passwordHash: string) {
  return prisma.user.create({ data: { email, passwordHash } });
}

/** Busca um usuário pelo e-mail, que deve estar em minúsculas. */
export function findUserByEmail(prisma: PrismaClient, email: string) {
  return prisma.user.findUnique({ where: { email } });
}

/** Grava uma sessão. */
export function createSession(
  prisma: PrismaClient,
  userId: string,
  tokenHash: string,
  expiresAt: Date,
) {
  return prisma.session.create({ data: { userId, tokenHash, expiresAt } });
}

/** Busca o dono de uma sessão que ainda não expirou, sem o hash da senha. */
export async function findSessionUser(prisma: PrismaClient, tokenHash: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: { user: { select: { id: true, email: true } } },
  });
  return session?.user ?? null;
}

/** Apaga uma sessão. Não falha se ela não existir. */
export async function deleteSession(prisma: PrismaClient, tokenHash: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash } });
}
