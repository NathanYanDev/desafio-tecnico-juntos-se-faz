import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CheckoutForm } from "@/components/checkout-form";
import { SessionProvider } from "@/components/session-provider";
import { ApiError, createOrder, getCurrentUser } from "@/lib/api";
import type { Order } from "@/lib/api-types";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  createOrder: vi.fn(),
  getCurrentUser: vi.fn(),
}));

const router = { replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const loginHref = "/entrar?voltar=%2Fcheckout%2Fp1";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue({ id: "u1", email: "ana@example.com" });
  window.history.replaceState(null, "", "/checkout/p1");
});

function renderForm() {
  render(
    <SessionProvider>
      <CheckoutForm productId="p1" />
    </SessionProvider>,
  );
}

const submit = async () =>
  userEvent.click(await screen.findByRole("button", { name: "Ir para o pagamento" }));

it("não leva ao login quando a consulta da sessão falha", async () => {
  vi.mocked(getCurrentUser).mockRejectedValueOnce(new ApiError("api_unavailable"));
  renderForm();

  await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

  expect(await screen.findByLabelText("Nome")).toBeDefined();
  expect(router.replace).not.toHaveBeenCalled();
});

describe("CheckoutForm", () => {
  beforeEach(renderForm);

  it("cria o pedido com o e-mail da conta já preenchido e vai para ele", async () => {
    vi.mocked(createOrder).mockResolvedValue({ id: "pedido-1" } as Order);

    await userEvent.type(await screen.findByLabelText("Nome"), "Ana Souza");
    await submit();

    expect(createOrder).toHaveBeenCalledWith({
      productId: "p1",
      customerName: "Ana Souza",
      customerEmail: "ana@example.com",
    });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/pedidos/pedido-1"));
    // Até a próxima tela abrir, outro clique criaria outro pedido.
    expect(screen.getByRole("button")).toHaveProperty("disabled", true);
  });

  it("aponta os campos vazios sem chamar a API", async () => {
    await userEvent.clear(await screen.findByLabelText("E-mail"));
    await submit();

    expect(screen.getByText("Informe o nome")).toBeDefined();
    expect(screen.getByText("Informe o e-mail")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("Nome"));
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("mostra uma falha da API e deixa tentar de novo", async () => {
    vi.mocked(createOrder).mockRejectedValue(new ApiError("product_not_found"));

    await userEvent.type(await screen.findByLabelText("Nome"), "Ana Souza");
    await submit();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Este material não existe ou não está mais à venda.",
    );
    expect(screen.getByRole("button")).toHaveProperty("disabled", false);
    expect(screen.getByLabelText("Nome")).toHaveProperty("value", "Ana Souza");
  });

  it("leva ao login se a sessão expirar com a tela aberta", async () => {
    vi.mocked(createOrder).mockRejectedValue(new ApiError("unauthenticated"));

    await userEvent.type(await screen.findByLabelText("Nome"), "Ana Souza");
    await submit();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(loginHref));
  });
});

it("leva ao login quem não está logado, sem mostrar o formulário", async () => {
  vi.mocked(getCurrentUser).mockRejectedValue(new ApiError("unauthenticated"));
  renderForm();

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(loginHref));
  expect(screen.queryByLabelText("Nome")).toBeNull();
});
