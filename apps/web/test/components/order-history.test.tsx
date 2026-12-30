import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountNav } from "@/components/account-nav";
import { OrderHistory } from "@/components/order-history";
import { SessionProvider } from "@/components/session-provider";
import { ApiError, getCurrentUser, listOrders } from "@/lib/api";
import type { OrderStatus, OrderSummary, Page } from "@/lib/api-types";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  getCurrentUser: vi.fn(),
  listOrders: vi.fn(),
}));

const router = { replace: vi.fn(), push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/pedidos" }));

const order: OrderSummary = {
  id: "pedido-1",
  status: "paid",
  amountCents: 3990,
  createdAt: "2026-12-29T15:00:00.000Z",
  product: { id: "p1", slug: "guia-pratico-de-git", name: "Guia prático de Git" },
};
const pageOf = (items: OrderSummary[], total = items.length): Page<OrderSummary> => ({
  items,
  page: 1,
  pageSize: 10,
  total,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue({ id: "u1", email: "ana@example.com" });
});

const history = (page = 1, status?: OrderStatus) => (
  <SessionProvider>
    <AccountNav />
    <OrderHistory page={page} status={status} />
  </SessionProvider>
);
const summary = () => screen.getByRole("status").textContent;

describe("OrderHistory", () => {
  it("não leva ao login quando a consulta da sessão falha", async () => {
    vi.mocked(getCurrentUser).mockRejectedValueOnce(new ApiError("api_unavailable"));
    vi.mocked(listOrders).mockResolvedValue(pageOf([order]));
    render(history());

    await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByRole("link", { name: "Guia prático de Git" })).toBeDefined();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("mostra cada pedido com data, valor e status, e leva à tela dele", async () => {
    vi.mocked(listOrders).mockResolvedValue(pageOf([order]));
    render(history());
    expect(summary()).toBe("Carregando pedidos…");

    const link = await screen.findByRole("link", { name: "Guia prático de Git" });
    const item = within(link.closest("li")!);

    expect(link.getAttribute("href")).toBe("/pedidos/pedido-1");
    expect(item.getByText("29 de dezembro de 2026")).toBeDefined();
    expect(item.getByText(/39,90/)).toBeDefined();
    expect(item.getByText("Pago")).toBeDefined();
    expect(summary()).toBe("1 pedido");
  });

  it("filtra por status, marca o filtro atual e volta à primeira página ao trocar", async () => {
    vi.mocked(listOrders).mockResolvedValue(pageOf([order], 25));
    render(history(2, "paid"));
    await screen.findByText("25 pedidos");

    expect(listOrders).toHaveBeenCalledWith({ page: 2, status: "paid" }, expect.anything());
    const link = (name: string) => screen.getByRole("link", { name });
    expect(link("Pagos").getAttribute("aria-current")).toBe("true");
    expect(link("Todos").getAttribute("aria-current")).toBeNull();
    expect(link("Todos").getAttribute("href")).toBe("/pedidos");
    expect(link("Cancelados").getAttribute("href")).toBe("/pedidos?status=cancelled");
    // A paginação mantém o filtro.
    expect(link("Anterior").getAttribute("href")).toBe("/pedidos?status=paid");
    expect(link("Próxima").getAttribute("href")).toBe("/pedidos?status=paid&pagina=3");
  });

  it("não mostra os pedidos do filtro anterior enquanto o novo carrega", async () => {
    vi.mocked(listOrders)
      .mockResolvedValueOnce(pageOf([order]))
      .mockResolvedValueOnce(pageOf([]));
    const { rerender } = render(history());
    await screen.findByText("Guia prático de Git");

    rerender(history(1, "cancelled"));

    expect(screen.queryByText("Guia prático de Git")).toBeNull();
    expect(summary()).toBe("Carregando pedidos…");
    expect(await screen.findByText("Nenhum pedido com este status.")).toBeDefined();
  });

  it("mantém o foco na lista ao trocar de página", async () => {
    vi.mocked(listOrders).mockResolvedValue(pageOf([order], 25));
    const { rerender } = render(history());
    (await screen.findByRole("link", { name: "Próxima" })).focus();

    rerender(history(2));

    await screen.findByText("25 pedidos");
    expect(document.activeElement).toBe(screen.getByRole("status"));
  });

  it("convida a ver os materiais quando ainda não há pedidos", async () => {
    vi.mocked(listOrders).mockResolvedValue(pageOf([]));
    render(history());

    expect(await screen.findByText("Você ainda não fez nenhum pedido.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Ver todos os materiais" })).toBeDefined();
  });

  it("oferece a primeira página quando a pedida não existe", async () => {
    vi.mocked(listOrders).mockResolvedValue(pageOf([], 3));
    render(history(9));

    expect(await screen.findByText("Não há pedidos nesta página.")).toBeDefined();
    const link = screen.getByRole("link", { name: "Ir para a primeira página" });
    expect(link.getAttribute("href")).toBe("/pedidos");
  });

  it("mostra a falha e deixa tentar de novo", async () => {
    vi.mocked(listOrders)
      .mockRejectedValueOnce(new ApiError("api_unavailable"))
      .mockResolvedValue(pageOf([order]));
    render(history());

    await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    expect(await screen.findByText("1 pedido")).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leva ao login se a sessão expirou, guardando o filtro", async () => {
    window.history.replaceState(null, "", "/pedidos?status=paid");
    vi.mocked(listOrders).mockRejectedValue(new ApiError("unauthenticated"));
    render(history(1, "paid"));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/entrar?voltar=%2Fpedidos%3Fstatus%3Dpaid"),
    );
  });
});

it("o cabeçalho leva aos pedidos quem está logado", async () => {
  vi.mocked(listOrders).mockResolvedValue(pageOf([]));
  render(history());

  const link = await screen.findByRole("link", { name: "Pedidos" });
  expect(link.getAttribute("href")).toBe("/pedidos");
});
