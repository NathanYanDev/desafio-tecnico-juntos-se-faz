import { defineConfig, devices } from "@playwright/test";

const databaseUrl =
  process.env.E2E_DATABASE_URL ?? "postgresql://loja:loja@localhost:5432/loja_e2e";

// O que o teste precisa controlar. Estes valores têm prioridade sobre os do .env.
const env = {
  DATABASE_URL: databaseUrl,
  WEB_ORIGIN: "http://localhost:3000",
  API_URL: "http://localhost:4000",
  API_PORT: "4000",
  MOCK_PORT: "4010",
  GATEWAY_BASE_URL: "http://localhost:4010/gateway/api/v1",
  GATEWAY_TOKEN: "token-do-e2e",
  PAYMENT_WEBHOOK_SECRET: "segredo-do-e2e-com-mais-de-32-caracteres",
  PAYMENT_SANDBOX_CONTROLS: "true",
  MOCK_SCENARIO: "normal",
};

// Com o `pnpm dev` no ar, o teste usaria o banco de desenvolvimento. Por isso ele não reaproveita
// servidores: se uma porta estiver ocupada, falha e avisa.
const server = { cwd: "../..", env, reuseExistingServer: false, timeout: 60_000 };

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  // Em desenvolvimento, o Next compila cada tela na primeira visita.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: env.WEB_ORIGIN, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: [
    {
      ...server,
      command:
        "pnpm --filter @loja/api db:deploy && pnpm --filter @loja/api db:seed && pnpm --filter @loja/api dev",
      url: `${env.API_URL}/health`,
    },
    {
      ...server,
      command: "pnpm --filter @loja/gateway-mock dev",
      // Sem token, responde 401, que já basta para o Playwright saber que está no ar.
      url: `${env.GATEWAY_BASE_URL}/health`,
    },
    { ...server, command: "pnpm --filter @loja/web dev", url: `${env.WEB_ORIGIN}/entrar` },
  ],
});
