/** Cenários de falha do mock. Não existem no gateway original: servem só para testar a API. */
export const mockScenarios = ["normal", "timeout", "error", "unavailable", "rate_limit"] as const;

export type MockScenario = (typeof mockScenarios)[number];

export interface MockConfig {
  port: number;
  /** Sem token configurado, o mock responde 503, como descreve a página do gateway. */
  token: string | undefined;
  scenario: MockScenario;
}

function isMockScenario(value: string): value is MockScenario {
  return (mockScenarios as readonly string[]).includes(value);
}

/**
 * Lê a configuração do mock a partir das variáveis de ambiente.
 *
 * @throws {Error} Se a porta ou o cenário forem inválidos. Falhar ao iniciar evita testar, sem
 * perceber, um cenário diferente do pretendido.
 */
export function loadConfig(env: NodeJS.ProcessEnv): MockConfig {
  const port = Number(env.MOCK_PORT || 4010);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`MOCK_PORT inválida: "${env.MOCK_PORT}"`);
  }

  const scenario = env.MOCK_SCENARIO || "normal";
  if (!isMockScenario(scenario)) {
    throw new Error(`MOCK_SCENARIO inválido: "${scenario}". Use: ${mockScenarios.join(", ")}`);
  }

  return { port, token: env.GATEWAY_TOKEN || undefined, scenario };
}
