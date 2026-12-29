import type { CookieOptions, Request } from "express";
import type { PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../http/app-error.js";
import { getUserByToken, type PublicUser } from "./auth.service.js";

export const sessionCookieName = "session";

/** Opções do cookie de sessão. `secure` exige HTTPS, que não existe no desenvolvimento local. */
export function sessionCookieOptions(secure: boolean): CookieOptions {
  // `httpOnly` impede a leitura por JavaScript; `lax`, o envio em POST vindo de outros sites.
  return { httpOnly: true, sameSite: "lax", secure, path: "/" };
}

/** Lê o token do cookie de sessão. */
export function readSessionToken(req: Request): string | undefined {
  const token: unknown = req.cookies[sessionCookieName];
  // O cookie-parser converte valores que começam com `j:` em objetos.
  return typeof token === "string" ? token : undefined;
}

/**
 * Devolve o usuário da sessão. Chame no início de toda rota que exige login.
 *
 * @throws {AppError} 401 `unauthenticated`.
 */
export async function requireUser(prisma: PrismaClient, req: Request): Promise<PublicUser> {
  const token = readSessionToken(req);
  const user = token ? await getUserByToken(prisma, token) : null;
  if (!user) throw new AppError(401, "unauthenticated", "Entre na sua conta para continuar.");
  return user;
}
