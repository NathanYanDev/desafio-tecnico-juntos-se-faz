import { Router, type Response } from "express";
import { z } from "zod";
import type { PrismaClient } from "../generated/prisma/client.js";
import { validateBody } from "../http/validate-request.js";
import {
  checkCredentials,
  endSession,
  registerUser,
  sessionDurationMs,
  startSession,
} from "./auth.service.js";
import {
  readSessionToken,
  requireUser,
  sessionCookieName,
  sessionCookieOptions,
} from "./session-cookie.js";

const emailSchema = z
  .string("Informe o e-mail")
  .trim()
  .toLowerCase()
  .max(254, "E-mail muito longo")
  .pipe(z.email("E-mail inválido"));

const registerSchema = z.object({
  email: emailSchema,
  password: z
    .string("Informe a senha")
    .min(8, "A senha precisa ter pelo menos 8 caracteres")
    .max(128, "A senha pode ter no máximo 128 caracteres"),
});

// O login não repete as regras da senha: se elas mudarem, contas antigas continuam entrando.
const loginSchema = z.object({
  email: emailSchema,
  password: z.string("Informe a senha").min(1, "Informe a senha"),
});

/** Rotas de cadastro, login e sessão. */
export function createAuthRouter(prisma: PrismaClient, secureCookie: boolean): Router {
  const router = Router();
  const cookieOptions = sessionCookieOptions(secureCookie);

  async function openSession(res: Response, userId: string): Promise<void> {
    const token = await startSession(prisma, userId);
    res.cookie(sessionCookieName, token, { ...cookieOptions, maxAge: sessionDurationMs });
  }

  // O cadastro já deixa a pessoa logada.
  router.post("/register", async (req, res) => {
    const { email, password } = validateBody(registerSchema, req.body);
    const user = await registerUser(prisma, email, password);
    await openSession(res, user.id);
    res.status(201).json(user);
  });

  router.post("/login", async (req, res) => {
    const { email, password } = validateBody(loginSchema, req.body);
    const user = await checkCredentials(prisma, email, password);
    await openSession(res, user.id);
    res.json(user);
  });

  router.post("/logout", async (req, res) => {
    const token = readSessionToken(req);
    if (token) await endSession(prisma, token);
    res.clearCookie(sessionCookieName, cookieOptions).status(204).end();
  });

  router.get("/me", async (req, res) => {
    res.json(await requireUser(prisma, req));
  });

  return router;
}
