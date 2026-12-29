import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, createPayment } from "@/lib/api";
import type { Payment, PaymentStatus } from "@/lib/api-types";
import { requestPix } from "@/lib/request-pix";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  createPayment: vi.fn(),
}));

const withStatus = (status: PaymentStatus) => ({ status }) as Payment;
const usedKeys = () => vi.mocked(createPayment).mock.calls.map(([, key]) => key);

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe("requestPix", () => {
  it.each(["gateway_timeout", "gateway_unavailable", "network_error"])(
    "repete a mesma chave depois de %s",
    async (code) => {
      vi.mocked(createPayment)
        .mockRejectedValueOnce(new ApiError(code))
        .mockResolvedValueOnce(withStatus("pending"));

      await expect(requestPix("pedido-1")).rejects.toMatchObject({ code });
      await requestPix("pedido-1");

      const [first, second] = usedKeys();
      expect(first).toMatch(/^[0-9a-f-]{36}$/);
      expect(second).toBe(first);
    },
  );

  it.each(["declined", "failed", "expired"] as const)(
    "usa uma chave nova quando a guardada era de uma tentativa %s",
    async (status) => {
      vi.mocked(createPayment).mockResolvedValueOnce(withStatus("pending"));
      await requestPix("pedido-1");
      vi.mocked(createPayment)
        .mockResolvedValueOnce(withStatus(status))
        .mockResolvedValueOnce(withStatus("pending"));

      await expect(requestPix("pedido-1")).resolves.toEqual(withStatus("pending"));

      const [first, replayed, renewed] = usedKeys();
      expect(replayed).toBe(first);
      expect(renewed).not.toBe(first);
    },
  );

  it("não tenta de novo um pagamento já aprovado", async () => {
    vi.mocked(createPayment).mockResolvedValue(withStatus("approved"));

    await requestPix("pedido-1");

    expect(createPayment).toHaveBeenCalledOnce();
  });

  it("não mistura as chaves de pedidos diferentes", async () => {
    vi.mocked(createPayment).mockResolvedValue(withStatus("pending"));

    await requestPix("pedido-1");
    await requestPix("pedido-2");

    expect(new Set(usedKeys()).size).toBe(2);
  });
});
