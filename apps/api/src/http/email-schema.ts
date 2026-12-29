import { z } from "zod";

/** E-mail vindo de um formulário, sem espaços nas pontas e em minúsculas. */
export const emailSchema = z
  .string("Informe o e-mail")
  .trim()
  .toLowerCase()
  .max(254, "E-mail muito longo")
  .pipe(z.email("E-mail inválido"));
