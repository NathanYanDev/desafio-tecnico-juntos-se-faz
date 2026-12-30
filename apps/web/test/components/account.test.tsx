import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountForm } from "@/components/account-form";
import { AccountNav } from "@/components/account-nav";
import { SessionProvider } from "@/components/session-provider";
import { ApiError, getCurrentUser, login, logout, register } from "@/lib/api";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
}));

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/produtos/p1",
}));

const ana = { id: "u1", email: "ana@example.com" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentUser).mockRejectedValue(new ApiError("unauthenticated"));
});

function renderForm(mode: "login" | "register") {
  render(
    <SessionProvider>
      <AccountNav />
      <AccountForm mode={mode} returnPath="/checkout/p1" />
    </SessionProvider>,
  );
}

async function fillAndSubmit(email: string, password: string, button: string) {
  if (email) await userEvent.type(screen.getByLabelText("E-mail"), email);
  if (password) await userEvent.type(screen.getByLabelText("Senha"), password);
  await userEvent.click(screen.getByRole("button", { name: button }));
}

describe("AccountForm", () => {
  it("entra, volta para a tela de origem e atualiza o cabeçalho", async () => {
    vi.mocked(login).mockResolvedValue(ana);
    renderForm("login");

    await fillAndSubmit("ana@example.com", "senha-de-teste", "Entrar");

    expect(login).toHaveBeenCalledWith("ana@example.com", "senha-de-teste");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/checkout/p1"));
    expect(screen.getByRole("button", { name: "Sair" })).toBeDefined();
  });

  it("cria a conta no modo de cadastro", async () => {
    vi.mocked(register).mockResolvedValue(ana);
    renderForm("register");

    await fillAndSubmit("ana@example.com", "senha-de-teste", "Criar conta");

    expect(register).toHaveBeenCalledWith("ana@example.com", "senha-de-teste");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/checkout/p1"));
  });

  it("não mostra o formulário a quem já está logado: leva direto à tela de origem", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(ana);
    renderForm("login");

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/checkout/p1"));
  });

  it("aponta os campos vazios sem chamar a API e leva o foco ao primeiro", async () => {
    renderForm("login");

    await fillAndSubmit("", "", "Entrar");

    const email = screen.getByLabelText("E-mail");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(email.getAttribute("aria-describedby")!)?.textContent).toBe(
      "Informe o e-mail",
    );
    expect(document.activeElement).toBe(email);
    expect(screen.getByText("Informe a senha")).toBeDefined();
    expect(login).not.toHaveBeenCalled();
  });

  it("exige 8 caracteres só no cadastro, mantendo a dica ligada ao campo", async () => {
    renderForm("register");

    await fillAndSubmit("ana@example.com", "curta", "Criar conta");

    const password = screen.getByLabelText("Senha");
    expect(password.getAttribute("aria-describedby")).toBe("password-dica password-erro");
    expect(document.activeElement).toBe(password);
    expect(register).not.toHaveBeenCalled();
  });

  it("mostra no campo o erro que veio da API", async () => {
    const fields = [{ field: "email", message: "E-mail inválido" }];
    vi.mocked(register).mockRejectedValue(new ApiError("validation_error", fields));
    renderForm("register");

    await fillAndSubmit("ana", "senha-de-teste", "Criar conta");

    expect(await screen.findByText("E-mail inválido")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("E-mail"));
  });

  it("desabilita o botão durante o envio e o libera depois de um erro, sem apagar os dados", async () => {
    let fail = (_error: Error) => {};
    vi.mocked(login).mockReturnValue(new Promise((_, reject) => (fail = reject)));
    renderForm("login");

    await fillAndSubmit("ana@example.com", "senha-errada", "Entrar");
    expect(screen.getByRole("button", { name: "Aguarde…" })).toHaveProperty("disabled", true);

    fail(new ApiError("invalid_credentials"));

    expect((await screen.findByRole("alert")).textContent).toBe("E-mail ou senha incorretos.");
    expect(screen.getByRole("button", { name: "Entrar" })).toHaveProperty("disabled", false);
    expect(screen.getByLabelText("E-mail")).toHaveProperty("value", "ana@example.com");
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe("AccountNav", () => {
  const renderNav = () =>
    render(
      <SessionProvider>
        <AccountNav />
      </SessionProvider>,
    );

  it("leva ao login guardando a página atual", async () => {
    renderNav();

    const link = await screen.findByRole("link", { name: "Entrar" });
    expect(link.getAttribute("href")).toBe("/entrar?voltar=%2Fprodutos%2Fp1");
  });

  it("oferece o login quando não consegue saber se há alguém logado", async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new ApiError("too_many_requests"));
    renderNav();

    expect(await screen.findByRole("link", { name: "Entrar" })).toBeDefined();
  });

  it("encerra a sessão", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(ana);
    vi.mocked(logout).mockResolvedValue();
    renderNav();

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("link", { name: "Entrar" })).toBeDefined();
    expect(router.push).toHaveBeenCalledWith("/");
  });

  it("avisa se não conseguir sair, e a pessoa continua logada", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(ana);
    vi.mocked(logout).mockRejectedValue(new ApiError("network_error"));
    renderNav();

    await userEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("alert")).toBeDefined();
    expect(screen.getByRole("button", { name: "Sair" })).toBeDefined();
  });
});
