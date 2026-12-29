import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PaymentStatus } from "@/components/payment-status";

describe("PaymentStatus", () => {
  it.each([
    ["pending", "Aguardando pagamento"],
    ["approved", "Pagamento aprovado"],
    ["declined", "Pagamento recusado"],
    ["failed", "O pagamento falhou"],
    ["expired", "O Pix expirou"],
    ["cancelled", "Pagamento cancelado"],
  ] as const)("anuncia o status %s como %s", (status, title) => {
    render(<PaymentStatus status={status} onRetry={vi.fn()} />);

    const region = screen.getByRole("status");
    expect(region.contains(screen.getByRole("heading", { name: title }))).toBe(true);
  });

  it.each(["declined", "failed", "expired"] as const)("em %s, gera um novo Pix", async (status) => {
    const onRetry = vi.fn();
    render(<PaymentStatus status={status} onRetry={onRetry} />);

    await userEvent.click(screen.getByRole("button", { name: "Gerar novo Pix" }));

    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it.each(["approved", "cancelled"] as const)("em %s, só leva aos materiais", (status) => {
    render(<PaymentStatus status={status} onRetry={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Ver todos os materiais" })).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("em pending, não oferece ação", () => {
    render(<PaymentStatus status="pending" onRetry={vi.fn()} />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("não deixa pedir outro Pix enquanto um é gerado", async () => {
    const onRetry = vi.fn();
    render(<PaymentStatus status="declined" onRetry={onRetry} retrying />);

    await userEvent.click(screen.getByRole("button", { name: "Aguarde…" }));

    expect(onRetry).not.toHaveBeenCalled();
  });

  it("mantém a mesma região ao mudar de status, para o leitor de tela anunciar", () => {
    const { rerender } = render(<PaymentStatus status="pending" onRetry={vi.fn()} />);
    const region = screen.getByRole("status");

    rerender(<PaymentStatus status="approved" onRetry={vi.fn()} />);

    expect(screen.getByRole("status")).toBe(region);
    expect(region.textContent).toContain("Pagamento aprovado");
  });
});
