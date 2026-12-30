import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrderView } from "@/components/order-view";
import { SessionProvider } from "@/components/session-provider";
import {
  ApiError,
  createPayment,
  getCurrentUser,
  getOrder,
  simulatePayment,
} from "@/lib/api";
import type { Order, Payment } from "@/lib/api-types";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  createPayment: vi.fn(),
  getCurrentUser: vi.fn(),
  getOrder: vi.fn(),
  simulatePayment: vi.fn(),
}));

const router = { replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

function order(payment: Order["payment"] = null): Order {
  return {
    id: "pedido-1",
    status: "pending_payment",
    amountCents: 3990,
    createdAt: "2026-12-29T12:00:00.000Z",
    product: { id: "p1", slug: "guia-pratico-de-git", name: "Guia prático de Git" },
    payment,
  };
}
const pending = { id: "pag-1", status: "pending", pixCode: "PIX-1" } as const;
const unconfirmed = { ...pending, pixCode: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
  vi.mocked(getCurrentUser).mockResolvedValue({ id: "u1", email: "ana@example.com" });
});
afterEach(() => vi.useRealTimers());

const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

function renderOrder({ sandboxEnabled = true } = {}) {
  return render(
    <SessionProvider>
      <OrderView orderId="pedido-1" sandboxEnabled={sandboxEnabled} />
    </SessionProvider>,
  );
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("OrderView", () => {
  it("gera o Pix e mostra o código com o aviso de simulação", async () => {
    vi.mocked(getOrder).mockResolvedValueOnce(order()).mockResolvedValue(order(pending));
    vi.mocked(createPayment).mockResolvedValue({ status: "pending" } as Payment);
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Gerar código Pix" }));

    expect(await screen.findByText("PIX-1")).toBeDefined();
    expect(screen.getByText("Pagamento simulado.")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Aguardando pagamento" })).toBeDefined();
  });

  it("depois de um timeout, explica o que houve e deixa retomar", async () => {
    vi.mocked(getOrder).mockResolvedValueOnce(order()).mockResolvedValue(order(unconfirmed));
    vi.mocked(createPayment).mockRejectedValue(new ApiError("gateway_timeout"));
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Gerar código Pix" }));

    expect((await screen.findByRole("alert")).textContent).toContain("demorando");
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeDefined();
    // Sem código não há o que simular.
    expect(screen.queryByText("Simulador sandbox")).toBeNull();
  });

  it("retoma sem alarde um Pix que já estava em andamento", async () => {
    vi.mocked(getOrder).mockResolvedValueOnce(order()).mockResolvedValue(order(pending));
    vi.mocked(createPayment).mockRejectedValue(new ApiError("payment_pending"));
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Gerar código Pix" }));

    expect(await screen.findByText("PIX-1")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("avisa quando o Pix em andamento não pode ser retomado neste navegador", async () => {
    vi.mocked(getOrder).mockResolvedValue(order(unconfirmed));
    vi.mocked(createPayment).mockRejectedValue(new ApiError("payment_pending"));
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    expect((await screen.findByRole("alert")).textContent).toContain("outro navegador");
  });

  it.each(["order_not_found", "invalid_request"])("mostra não encontrado para %s", async (code) => {
    vi.mocked(getOrder).mockRejectedValue(new ApiError(code));
    renderOrder();

    expect(await screen.findByRole("heading", { name: "Pedido não encontrado" })).toBeDefined();
  });

  it("deixa tentar de novo quando o pedido não carrega", async () => {
    vi.mocked(getOrder)
      .mockRejectedValueOnce(new ApiError("api_unavailable"))
      .mockResolvedValue(order(pending));
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByText("PIX-1")).toBeDefined();
  });

  it("não leva ao login por uma falha temporária e carrega o pedido ao tentar de novo", async () => {
    vi.mocked(getCurrentUser).mockRejectedValueOnce(new ApiError("too_many_requests"));
    vi.mocked(getOrder).mockResolvedValue(order(pending));
    renderOrder();

    expect((await screen.findByRole("alert")).textContent).toContain("Aguarde um minuto");
    expect(router.replace).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByText("PIX-1")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("avisa quando o navegador não consegue criar a chave do Pix", async () => {
    vi.mocked(getOrder).mockResolvedValue(order());
    vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
      throw new TypeError("crypto.randomUUID is not a function");
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Gerar código Pix" }));

    expect((await screen.findByRole("alert")).textContent).toContain("https");
    expect(log).toHaveBeenCalledWith(expect.any(TypeError));
    expect(createPayment).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("leva ao login se a sessão tiver expirado", async () => {
    vi.mocked(getOrder).mockRejectedValue(new ApiError("unauthenticated"));
    renderOrder();

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(expect.stringContaining("/entrar")),
    );
  });
});

describe("consulta periódica", () => {
  it("consulta a cada 3 segundos enquanto pendente e para no estado final", async () => {
    vi.mocked(getOrder)
      .mockResolvedValueOnce(order(pending))
      .mockResolvedValueOnce(order(pending))
      .mockResolvedValue(order({ ...pending, status: "approved" }));
    renderOrder();
    await screen.findByText("PIX-1");
    expect(getOrder).toHaveBeenCalledTimes(1);

    await wait(3000);
    expect(getOrder).toHaveBeenCalledTimes(2);
    await wait(3000);
    expect(screen.getByRole("heading", { name: "Pagamento aprovado" })).toBeDefined();
    expect(screen.queryByText("PIX-1")).toBeNull();

    await wait(9000);
    expect(getOrder).toHaveBeenCalledTimes(3);
  });

  it("continua depois de uma falha, avisando sem tirar o código da tela", async () => {
    vi.mocked(getOrder)
      .mockResolvedValueOnce(order(pending))
      .mockRejectedValueOnce(new ApiError("network_error"))
      .mockResolvedValue(order(pending));
    renderOrder();
    await screen.findByText("PIX-1");

    await wait(3000);
    expect(screen.getByText(/Não foi possível atualizar o status/)).toBeDefined();
    expect(screen.getByText("PIX-1")).toBeDefined();

    await wait(3000);
    expect(screen.queryByText(/Não foi possível atualizar o status/)).toBeNull();
  });

  it("não consulta antes de haver um pagamento e para ao sair da tela", async () => {
    vi.mocked(getOrder).mockResolvedValue(order());
    const first = renderOrder();
    await screen.findByRole("button", { name: "Gerar código Pix" });
    await wait(6000);
    expect(getOrder).toHaveBeenCalledTimes(1);
    first.unmount();

    vi.mocked(getOrder).mockResolvedValue(order(pending));
    const second = renderOrder();
    await screen.findByText("PIX-1");
    second.unmount();
    await wait(6000);
    expect(getOrder).toHaveBeenCalledTimes(2);
  });
});

describe("simulador", () => {
  it("simula, atualiza o status e mantém o foco na área do pagamento", async () => {
    vi.mocked(getOrder)
      .mockResolvedValueOnce(order(pending))
      .mockResolvedValue(order({ ...pending, status: "declined" }));
    vi.mocked(simulatePayment).mockResolvedValue({} as Payment);
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Recusar" }));

    expect(simulatePayment).toHaveBeenCalledWith("pag-1", "decline");
    expect(await screen.findByRole("heading", { name: "Pagamento recusado" })).toBeDefined();
    expect(screen.queryByText("Simulador sandbox")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Pagamento" }));
  });

  it("não aparece quando está desligado no ambiente", async () => {
    vi.mocked(getOrder).mockResolvedValue(order(pending));
    renderOrder({ sandboxEnabled: false });

    await screen.findByText("PIX-1");
    expect(screen.queryByText("Simulador sandbox")).toBeNull();
  });
});

describe("copiar código", () => {
  it("copia e confirma", async () => {
    vi.mocked(getOrder).mockResolvedValue(order(pending));
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Copiar código" }));

    expect(await screen.findByText("Código copiado.")).toBeDefined();
    await expect(navigator.clipboard.readText()).resolves.toBe("PIX-1");
  });

  it("orienta a copiar à mão se o navegador negar", async () => {
    vi.mocked(getOrder).mockResolvedValue(order(pending));
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("negado"));
    renderOrder();

    await user.click(await screen.findByRole("button", { name: "Copiar código" }));

    expect(await screen.findByText(/Selecione o código/)).toBeDefined();
  });
});
