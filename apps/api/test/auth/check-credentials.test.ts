import { expect, it, vi } from "vitest";
import { checkCredentials } from "../../src/auth/auth.service.js";
import { verifyPassword } from "../../src/auth/password.js";
import type { PrismaClient } from "../../src/generated/prisma/client.js";

vi.mock("../../src/auth/password.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../src/auth/password.js")>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

// Conta as conferências em vez de medir o tempo, que varia de uma máquina para outra.
it("confere a senha mesmo quando o e-mail não existe, para o tempo não revelar isso", async () => {
  const prisma = { user: { findUnique: async () => null } } as unknown as PrismaClient;

  await expect(checkCredentials(prisma, "bia@example.com", "senha-errada")).rejects.toMatchObject({
    code: "invalid_credentials",
  });

  expect(verifyPassword).toHaveBeenCalledTimes(1);
  // Um hash malformado falharia antes do cálculo ou com outro erro.
  await expect(vi.mocked(verifyPassword).mock.results[0]!.value).resolves.toBe(false);
});
