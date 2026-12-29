import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProductPage from "@/app/produtos/[id]/page";
import { ApiError, getProduct } from "@/lib/api";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  getProduct: vi.fn(),
}));

const openPage = (id: string) => ProductPage({ params: Promise.resolve({ id }) });

beforeEach(() => vi.resetAllMocks());

describe("página do produto", () => {
  it("mostra o material e leva ao checkout", async () => {
    vi.mocked(getProduct).mockResolvedValue({
      id: "p1",
      slug: "guia-pratico-de-git",
      name: "Guia prático de Git",
      description: "E-book com exercícios.",
      priceCents: 3990,
    });

    render(await openPage("p1"));

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Guia prático de Git");
    expect(screen.getByText("E-book com exercícios.")).toBeDefined();
    expect(screen.getByText(/^R\$\s39,90$/)).toBeDefined();
    const buy = screen.getByRole("link", { name: "Comprar com Pix" });
    expect(buy.getAttribute("href")).toBe("/checkout/p1");
  });

  it.each(["product_not_found", "invalid_request"])("trata %s como não encontrado", async (code) => {
    vi.mocked(getProduct).mockRejectedValue(new ApiError(code));

    // Formato interno do notFound() do Next.
    await expect(openPage("x")).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("não esconde outras falhas atrás de um 404", async () => {
    vi.mocked(getProduct).mockRejectedValue(new ApiError("api_unavailable"));

    await expect(openPage("x")).rejects.toMatchObject({ code: "api_unavailable" });
  });
});
