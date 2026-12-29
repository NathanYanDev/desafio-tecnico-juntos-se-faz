import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/auth/password.js";

describe("senha", () => {
  it("aceita só a senha original", async () => {
    const hash = await hashPassword("senha-correta");

    await expect(verifyPassword("senha-correta", hash)).resolves.toBe(true);
    await expect(verifyPassword("senha-errada", hash)).resolves.toBe(false);
  });

  it("gera hashes diferentes para a mesma senha, sem contê-la", async () => {
    const first = await hashPassword("senha-correta");
    const second = await hashPassword("senha-correta");

    expect(first).not.toBe(second);
    expect(first).not.toContain("senha-correta");
  });
});
