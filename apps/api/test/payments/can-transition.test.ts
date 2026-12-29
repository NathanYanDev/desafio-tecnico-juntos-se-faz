import { describe, expect, it } from "vitest";
import { PaymentStatus } from "../../src/generated/prisma/client.js";
import { canTransition } from "../../src/payments/can-transition.js";

// Escrita à mão, e não calculada: repetir aqui a condição da função esconderia um erro nela.
const allowed = [
  "pending -> approved",
  "pending -> declined",
  "pending -> failed",
  "pending -> cancelled",
  "pending -> expired",
];

const statuses = Object.values(PaymentStatus);
const allPairs = statuses.flatMap((from) => statuses.map((to) => ({ from, to })));

describe("canTransition", () => {
  it.each(allPairs)("$from -> $to", ({ from, to }) => {
    expect(canTransition(from, to)).toBe(allowed.includes(`${from} -> ${to}`));
  });
});
