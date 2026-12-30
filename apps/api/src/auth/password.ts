import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Custo recomendado pelo OWASP para o scrypt. Usa cerca de 16 MB de memória por senha.
const options = { N: 2 ** 14, r: 8, p: 5 };
const keyLength = 32;

/** Hash que nenhuma senha conhecida produz, para conferir quando o usuário não existe. */
export const unmatchableHash = `${"00".repeat(16)}:${"00".repeat(keyLength)}`;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** Gera o hash de uma senha no formato `salt:hash`. A mesma senha gera um hash diferente a cada vez. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

/** Confere uma senha com um hash criado por `hashPassword`. */
export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  const [salt = "", expectedKey = ""] = passwordHash.split(":");
  const key = await deriveKey(password, Buffer.from(salt, "hex"));
  // Leva sempre o mesmo tempo, para a demora não revelar quanto do hash está certo.
  return timingSafeEqual(key, Buffer.from(expectedKey, "hex"));
}
