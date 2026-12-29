import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductList } from "@/components/product-list";
import { listProducts } from "@/lib/api";

vi.mock("@/lib/api");

const product = {
  id: "p1",
  slug: "guia-pratico-de-git",
  name: "Guia prático de Git",
  description: "E-book",
  priceCents: 3990,
};

function mockPage(data: { items?: (typeof product)[]; page?: number; total?: number }) {
  vi.mocked(listProducts).mockResolvedValue({
    items: [product],
    page: 1,
    pageSize: 12,
    total: 1,
    ...data,
  });
}

beforeEach(() => vi.resetAllMocks());

describe("ProductList", () => {
  it("mostra nome, preço e link de cada material", async () => {
    mockPage({ items: [product, { ...product, id: "p2", slug: "sem-capa", name: "Novo" }] });

    render(await ProductList({ page: 1 }));

    const link = screen.getByRole("link", { name: "Guia prático de Git" });
    expect(link.getAttribute("href")).toBe("/produtos/p1");
    // O Intl separa o símbolo com um espaço que não quebra linha.
    expect(screen.getAllByText(/^R\$\s39,90$/)).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Novo" })).toBeDefined();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("avisa quando não há materiais", async () => {
    mockPage({ items: [], total: 0 });

    render(await ProductList({ page: 1 }));

    expect(screen.getByText("Nenhum material à venda no momento.")).toBeDefined();
  });

  it.each([
    [1, ["Próxima"]],
    [2, ["Anterior", "Próxima"]],
    [3, ["Anterior"]],
  ])("na página %i de 3, mostra só os links que levam a algum lugar", async (page, expected) => {
    mockPage({ page, total: 25 });

    render(await ProductList({ page }));

    expect(listProducts).toHaveBeenCalledWith(page);
    const links = screen.getAllByRole("link", { name: /Anterior|Próxima/ });
    expect(links.map((link) => link.textContent)).toEqual(expected);
    expect(screen.getByText(`Página ${page} de 3`)).toBeDefined();
  });
});
