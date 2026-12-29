import type { ErrorRequestHandler } from "express";
import { AppError } from "./app-error.js";

/** Converte qualquer erro na resposta padrão `{ error: { code, message, details?, paymentId? } }`. */
export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  // Com a resposta já iniciada não dá para trocar o status: o Express encerra a conexão.
  if (res.headersSent) {
    next(error);
    return;
  }

  const { status, code, message, details, paymentId } = toAppError(error);
  // O log da requisição lê `res.err`. Erros 4xx são esperados e não precisam de stack.
  if (status >= 500) res.err = error;
  res.status(status).json({ error: { code, message, details, paymentId } });
};

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // O Express e o express.json marcam com status 4xx os erros causados pela requisição. A mensagem
  // original não é repassada: a de JSON inválido, por exemplo, contém um trecho do corpo.
  const { status, type } = (error ?? {}) as {
    status?: unknown;
    type?: unknown;
  };
  if (type === "entity.parse.failed") {
    return new AppError(
      400,
      "invalid_json",
      "O corpo da requisição não é um JSON válido.",
    );
  }
  if (status === 413) {
    return new AppError(
      413,
      "payload_too_large",
      "O corpo da requisição é grande demais.",
    );
  }
  if (typeof status === "number" && status >= 400 && status < 500) {
    return new AppError(400, "invalid_request", "Requisição inválida.");
  }
  return new AppError(500, "internal_error", "Erro interno. Tente novamente.");
}
