import { basePath, createApp } from "@loja/gateway-mock/app";
import { HttpPaymentGateway } from "../../src/gateway/http-payment-gateway.js";
import { startServer } from "./start-server.js";

type Scenario = Parameters<typeof createApp>[0]["scenario"];

const token = "token-de-teste";

/**
 * Sobe o mock do gateway e um cliente ligado a ele por HTTP. Mude `mock.scenario` durante o teste para
 * simular uma falha; `mock.requests` conta as chamadas recebidas.
 */
export async function startGatewayMock({ clientToken = token } = {}) {
  const mock = { scenario: "normal" as Scenario, requests: 0 };
  const url = await startServer((req, res) => {
    mock.requests += 1;
    createApp({ token, scenario: mock.scenario })(req, res);
  });
  const gateway = new HttpPaymentGateway({
    baseUrl: `${url}${basePath}`,
    token: clientToken,
    timeoutMs: 1000,
  });
  return { mock, gateway };
}
