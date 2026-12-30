import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import {
  createSession,
  createUser,
  deleteSession,
  findSessionUser,
  findUserByEmail,
} from "./auth.repository.js";
import { hashPassword, unmatchableHash, verifyPassword } from "./password.js";

/** Duração da sessão: 7 dias. */
export const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;

/** Usuário como a API o mostra, sem o hash da senha. */
export interface PublicUser {
  id: string;
  email: string;
}

/**
 * Cadastra um usuário.
 *
 * @throws {AppError} 409 `email_already_registered`.
 */
export async function registerUser(
  prisma: PrismaClient,
  email: string,
  password: string,
): Promise<PublicUser> {
  const passwordHash = await hashPassword(password);
  try {
    const user = await createUser(prisma, email, passwordHash);
    return { id: user.id, email: user.email };
  } catch (error) {
    // Quem decide é o índice único do banco. Consultar antes não bastaria para dois cadastros
    // simultâneos com o mesmo e-mail.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "email_already_registered", "Este e-mail já está cadastrado.");
    }
    throw error;
  }
}

/**
 * Confere e-mail e senha.
 *
 * @throws {AppError} 401 `invalid_credentials`, sem dizer qual dos dois está errado.
 */
export async function checkCredentials(
  prisma: PrismaClient,
  email: string,
  password: string,
): Promise<PublicUser> {
  const user = await findUserByEmail(prisma, email);
  // A senha é conferida mesmo sem usuário: uma resposta mais rápida revelaria que o e-mail não existe.
  const passwordMatches = await verifyPassword(password, user?.passwordHash ?? unmatchableHash);
  if (!user || !passwordMatches) {
    throw new AppError(401, "invalid_credentials", "E-mail ou senha incorretos.");
  }
  return { id: user.id, email: user.email };
}

/** Abre uma sessão e devolve o token que vai no cookie. */
export async function startSession(prisma: PrismaClient, userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await createSession(prisma, userId, hashToken(token), new Date(Date.now() + sessionDurationMs));
  return token;
}

/** Devolve o dono da sessão, ou `null` se ela não existir ou tiver expirado. */
export function getUserByToken(prisma: PrismaClient, token: string): Promise<PublicUser | null> {
  return findSessionUser(prisma, hashToken(token));
}

/** Encerra a sessão no servidor: o token deixa de valer mesmo se alguém o tiver copiado. */
export function endSession(prisma: PrismaClient, token: string): Promise<void> {
  return deleteSession(prisma, hashToken(token));
}

// SHA-256 basta aqui: o token é aleatório e longo, ao contrário de uma senha.
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
