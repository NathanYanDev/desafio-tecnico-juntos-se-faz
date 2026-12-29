import { z } from "zod";
import { AppError, type ErrorDetail } from "./app-error.js";

// As mensagens de validação chegam ao cliente, então ficam no idioma do resto da API.
z.config(z.locales.pt());

/**
 * Valida os params ou a query de uma rota. O resultado só tem os campos previstos no schema.
 *
 * @throws {AppError} 400 `invalid_request`, com um detalhe por campo inválido.
 */
export function validateRequest<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw new AppError(400, "invalid_request", "Requisição inválida.", toDetails(result.error));
}

/**
 * Valida o corpo de uma rota. O resultado só tem os campos previstos no schema.
 *
 * @throws {AppError} 422 `validation_error`, com um detalhe por campo inválido.
 */
export function validateBody<T>(schema: z.ZodType<T>, body: unknown): T {
  // Sem corpo, o Express deixa `undefined`. O objeto vazio faz o erro citar cada campo que falta.
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;
  throw new AppError(422, "validation_error", "Confira os dados.", toDetails(result.error));
}

function toDetails(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
}
