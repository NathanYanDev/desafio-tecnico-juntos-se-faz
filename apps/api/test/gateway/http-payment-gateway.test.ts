import { basePath, createApp } from "@loja/gateway-mock/app";
import { describe, expect, it } from "vitest";
import { HttpPaymentGateway } from "../../src/gateway/http-payment-gateway.js";
import { startServer } from "../helpers/start-server.js";

const token = "token-de-teste";
const pixInput = { amountInCents: 3990, reference: "pagamento-1" };

type Scenario = Parameters<typeof createApp>[0]["scenario"];

/** Cliente ligado ao mock de verdade, por HTTP. */
async function connectToMock({
  scenario = "normal" as Scenario,
  clientToken = token,
} = {}) {
  const url = await startServer(createApp({ token, scenario }));
  return new HttpPaymentGateway({
    baseUrl: `${url}${basePath}`,
    token: clientToken,
    timeoutMs: scenario === "timeout" ? 100 : 2000,
  });
}

/**
 * Cliente ligado a um servidor que devolve sempre o mesmo corpo. O mock nunca responde algo
 * incoerente, então esses casos precisam de um servidor próprio.
 */
async function connectToFixedResponse(responseBody: string) {
  const requests: string[] = [];
  const baseUrl = await startServer((req, res) => {
    let received = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => (received += chunk));
    req.on("end", () => {
      requests.push(received);
      res
        .writeHead(200, { "Content-Type": "application/json" })
        .end(responseBody);
    });
  });
  return {
    gateway: new HttpPaymentGateway({ baseUrl, token, timeoutMs: 2000 }),
    requests,
  };
}

describe("createPixPayment", () => {
  it("cria o pagamento e devolve o ID e o código Pix", async () => {
    const gateway = await connectToMock();

    const payment = await gateway.createPixPayment(pixInput);

    expect(payment.gatewayPaymentId).toMatch(/^payments_[0-9a-f]{16}$/);
    expect(payment.pixCode).toBe(
      `SIMULATED_PIX_NOT_PAYABLE_${payment.gatewayPaymentId}`,
    );
  });

  it("aceita URL base terminada em barra", async () => {
    const url = await startServer(createApp({ token, scenario: "normal" }));
    const gateway = new HttpPaymentGateway({
      baseUrl: `${url}${basePath}/`,
      token,
      timeoutMs: 2000,
    });

    await expect(gateway.createPixPayment(pixInput)).resolves.toBeDefined();
  });

  const validResponse = {
    id: "payments_0123456789abcdef",
    status: "pending",
    amount: 39.9,
    reference: "pagamento-1",
    pix_code: "SIMULATED_PIX",
  };

  it("converte centavos para reais ao enviar", async () => {
    const { gateway, requests } = await connectToFixedResponse(
      JSON.stringify(validResponse),
    );

    await gateway.createPixPayment(pixInput);

    expect(requests.map((body) => JSON.parse(body))).toEqual([
      {
        amount: 39.9,
        currency: "BRL",
        reference: "pagamento-1",
        method: "pix",
      },
    ]);
  });

  it.each([
    ["valor diferente", { amount: 3990 }, "amount"],
    ["referência diferente", { reference: "outra" }, "reference"],
    ["ID fora do formato", { id: "123" }, "id"],
    ["status diferente de pending", { status: "approved" }, "status"],
    ["código Pix ausente", { pix_code: undefined }, "pix_code"],
  ])("recusa resposta com %s", async (_description, change, field) => {
    const { gateway } = await connectToFixedResponse(
      JSON.stringify({ ...validResponse, ...change }),
    );

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "invalid_response",
      message: `Resposta inesperada do gateway em: ${field}`,
    });
  });

  it("recusa resposta que não é JSON", async () => {
    const { gateway } = await connectToFixedResponse("<html></html>");

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "invalid_response",
    });
  });
});

describe("simulate", () => {
  it.each([
    ["approve", "approved"],
    ["decline", "declined"],
    ["cancel", "cancelled"],
    ["expire", "expired"],
  ] as const)("%s devolve %s", async (action, status) => {
    const gateway = await connectToMock();
    const { gatewayPaymentId } = await gateway.createPixPayment(pixInput);

    await expect(gateway.simulate(gatewayPaymentId, action)).resolves.toBe(
      status,
    );
  });

  it.each([
    ["outro ID", { id: "payments_outro", status: "approved" }],
    ["outro status", { id: "payments_demo", status: "declined" }],
  ])("recusa resposta com %s", async (_description, response) => {
    const { gateway } = await connectToFixedResponse(JSON.stringify(response));

    await expect(
      gateway.simulate("payments_demo", "approve"),
    ).rejects.toMatchObject({
      reason: "invalid_response",
    });
  });
});

describe("falhas do gateway", () => {
  it("token inválido vira rejected", async () => {
    const gateway = await connectToMock({ clientToken: "outro-token" });

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "rejected",
      httpStatus: 401,
    });
  });

  it("valor inválido vira rejected", async () => {
    const gateway = await connectToMock();

    await expect(
      gateway.createPixPayment({ ...pixInput, amountInCents: 0 }),
    ).rejects.toMatchObject({ reason: "rejected", httpStatus: 422 });
  });

  it.each([
    ["error", 500],
    ["unavailable", 503],
    ["rate_limit", 429],
  ] as const)("cenário %s vira unavailable", async (scenario, httpStatus) => {
    const gateway = await connectToMock({ scenario });

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "unavailable",
      httpStatus,
    });
  });

  it("falta de resposta vira timeout", async () => {
    const gateway = await connectToMock({ scenario: "timeout" });

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "timeout",
    });
  });

  it("corpo que não termina de chegar vira timeout", async () => {
    const baseUrl = await startServer((_req, res) => {
      res.writeHead(200).write("{");
    });
    const gateway = new HttpPaymentGateway({ baseUrl, token, timeoutMs: 100 });

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "timeout",
    });
  });

  it("conexão derrubada vira unavailable", async () => {
    const baseUrl = await startServer((req) => {
      req.socket.destroy();
    });
    const gateway = new HttpPaymentGateway({ baseUrl, token, timeoutMs: 2000 });

    await expect(gateway.createPixPayment(pixInput)).rejects.toMatchObject({
      reason: "unavailable",
      httpStatus: undefined,
    });
  });
});
