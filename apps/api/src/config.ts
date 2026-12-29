import { z } from "zod";

export const logLevels = [
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "silent",
] as const;

export interface ApiConfig {
  port: number;
  databaseUrl: string;
  webOrigin: string;
  logLevel: (typeof logLevels)[number];
}

const envSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  WEB_ORIGIN: z
    .string()
    .refine(
      isHttpOrigin,
      "use só protocolo, domínio e porta, sem barra no fim",
    ),
  LOG_LEVEL: z.enum(logLevels).default("info"),
});

/** O navegador compara a origem como texto: uma barra a mais já faria o CORS falhar em silêncio. */
function isHttpOrigin(value: string): boolean {
  return (
    /^https?:/.test(value) &&
    URL.canParse(value) &&
    new URL(value).origin === value
  );
}

/**
 * Lê e valida a configuração da API a partir das variáveis de ambiente.
 *
 * @throws {Error} Se alguma variável faltar ou for inválida. A mensagem cita só os nomes, porque os
 * valores podem ser segredos.
 */
export function loadConfig(env: NodeJS.ProcessEnv): ApiConfig {
  // Uma linha `CHAVE=` no .env chega como texto vazio e deve valer como ausente.
  const filled = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== ""),
  );

  const result = envSchema.safeParse(filled);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(
      `Configuração inválida. Confira o .env.\n${problems.join("\n")}`,
    );
  }

  const { API_PORT, DATABASE_URL, WEB_ORIGIN, LOG_LEVEL } = result.data;
  return {
    port: API_PORT,
    databaseUrl: DATABASE_URL,
    webOrigin: WEB_ORIGIN,
    logLevel: LOG_LEVEL,
  };
}
