import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createOrder,
  createPayment,
  getOrder,
  listOrders,
  logout,
  simulatePayment,
} from "@/lib/api";

/** Troca o fetch por um que devolve sempre a mesma resposta e guarda as chamadas. */
function mockResponse(status: number, body?: unknown) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(text ?? null, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("requisições", () => {
  it("envia JSON para o rewrite do próprio site e devolve o corpo", async () => {
    const fetchMock = mockResponse(201, { id: "pedido-1" });
    const input = { productId: "p1", customerName: "Ana", customerEmail: "ana@example.com" };

    await expect(createOrder(input)).resolves.toEqual({ id: "pedido-1" });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/orders");
    expect(init).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  });

  it("envia a Idempotency-Key ao criar o pagamento", async () => {
    const fetchMock = mockResponse(201, { id: "pagamento-1" });

    await createPayment("pedido-1", "chave-1");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/orders/pedido-1/payments");
    expect(init?.headers).toEqual({ "Idempotency-Key": "chave-1" });
  });

  it("envia o filtro de status só quando ele existe", async () => {
    const fetchMock = mockResponse(200, { items: [] });

    await listOrders({ page: 1 });
    await listOrders({ page: 2, status: "paid" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/orders?page=1",
      "/api/orders?page=2&status=paid",
    ]);
  });

  it("aceita resposta sem corpo", async () => {
    mockResponse(204);

    await expect(logout()).resolves.toBeUndefined();
  });
});

describe("erros", () => {
  it("traduz o código e mantém os campos inválidos", async () => {
    const details = [{ field: "customerEmail", message: "E-mail inválido" }];
    mockResponse(422, { error: { code: "validation_error", message: "da API", details } });

    await expect(getOrder("1")).rejects.toMatchObject({
      name: "ApiError",
      code: "validation_error",
      message: "Confira os campos destacados.",
      fields: details,
    });
  });

  it("informa o pagamento a retomar", async () => {
    mockResponse(409, { error: { code: "payment_pending", message: "", paymentId: "pag-1" } });

    await expect(createPayment("1", "k")).rejects.toMatchObject({
      code: "payment_pending",
      paymentId: "pag-1",
    });
  });

  it("usa um texto geral para um código desconhecido", async () => {
    mockResponse(500, { error: { code: "codigo_novo", message: "detalhe interno" } });

    await expect(simulatePayment("1", "approve")).rejects.toMatchObject({
      code: "codigo_novo",
      message: "Algo deu errado. Tente de novo.",
    });
  });

  it("identifica a API fora do ar pela resposta sem o formato dela", async () => {
    mockResponse(500, "Internal Server Error");

    await expect(getOrder("1")).rejects.toMatchObject({ code: "api_unavailable" });
  });

  it("identifica falha de rede", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));

    await expect(getOrder("1")).rejects.toMatchObject({ code: "network_error" });
  });

  it("não transforma em erro da API o cancelamento feito pela tela", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) =>
      Promise.reject(init.signal?.reason),
    );

    await expect(getOrder("1", controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  });
});
