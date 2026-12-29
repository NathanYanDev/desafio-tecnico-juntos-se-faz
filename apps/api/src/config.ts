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
  /** Quantos proxies ficam entre o visitante e a API. */
  trustProxyHops: number;
  gateway: { baseUrl: string; token: string; timeoutMs: number };
  /** Segredo que assina os eventos do webhook. */
  paymentWebhookSecret: string;
  /** Registra a rota que simula o desfecho de um pagamento. */
  paymentSandboxControls: boolean;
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
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  GATEWAY_BASE_URL: z.url({ protocol: /^https?$/ }),
  GATEWAY_TOKEN: z.string(),
  GATEWAY_TIMEOUT_MS: z.coerce.number().int().min(1).max(60_000).default(5000),
  // Um segredo curto poderia ser descoberto por tentativa.
  PAYMENT_WEBHOOK_SECRET: z.string().min(32),
  // Só "true" e "false": um valor como "0" ou "sim" falha ao iniciar, em vez de ser interpretado.
  PAYMENT_SANDBOX_CONTROLS: z.enum(["true", "false"]).default("false"),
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

  const data = result.data;
  return {
    port: data.API_PORT,
    databaseUrl: data.DATABASE_URL,
    webOrigin: data.WEB_ORIGIN,
    logLevel: data.LOG_LEVEL,
    trustProxyHops: data.TRUST_PROXY_HOPS,
    gateway: {
      baseUrl: data.GATEWAY_BASE_URL,
      token: data.GATEWAY_TOKEN,
      timeoutMs: data.GATEWAY_TIMEOUT_MS,
    },
    paymentWebhookSecret: data.PAYMENT_WEBHOOK_SECRET,
    paymentSandboxControls: data.PAYMENT_SANDBOX_CONTROLS === "true",
  };
}
