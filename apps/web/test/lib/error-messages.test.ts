import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getErrorMessage } from "@/lib/error-messages";

const apiSource = join(import.meta.dirname, "../../../api/src");

/** Códigos usados em `new AppError(status, "codigo", ...)` no código da API. */
function findApiCodes(): string[] {
  const codes = readdirSync(apiSource, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.startsWith("generated"))
    .flatMap((file) => [
      ...readFileSync(join(apiSource, file), "utf8").matchAll(/new AppError\(\s*\d+,\s*"(\w+)"/g),
    ])
    .map((match) => match[1]!);
  return [...new Set(codes)];
}

// Erros que o site não provoca: rota, corpo e assinatura são definidos pelo próprio código.
const notShown = [
  "route_not_found",
  "invalid_json",
  "payload_too_large",
  "invalid_signature",
  "idempotency_key_reused",
  "internal_error",
];

describe("getErrorMessage", () => {
  const codes = findApiCodes();
  const fallback = getErrorMessage("codigo_desconhecido");

  it("encontra os códigos no código da API", () => {
    expect(codes).toContain("payment_pending");
  });

  it.each(codes.filter((code) => !notShown.includes(code)))("traduz %s", (code) => {
    expect(getErrorMessage(code)).not.toBe(fallback);
  });
});
