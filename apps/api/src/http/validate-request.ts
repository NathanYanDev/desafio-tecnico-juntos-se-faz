import { z } from "zod";
import { AppError } from "./app-error.js";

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

  const details = result.error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));
  throw new AppError(400, "invalid_request", "Requisição inválida.", details);
}
