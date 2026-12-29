import { expect, it } from "vitest";
import { parseOrderStatus } from "@/lib/order-status";

it.each(["pending_payment", "paid", "cancelled"])("aceita o status %s", (status) => {
  expect(parseOrderStatus(status)).toBe(status);
});

it.each([undefined, "", "pago", "toString", ["paid", "cancelled"]])(
  "trata %j como todos os pedidos",
  (value) => {
    expect(parseOrderStatus(value)).toBeUndefined();
  },
);
