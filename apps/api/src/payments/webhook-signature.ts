import { createHmac, timingSafeEqual } from "node:crypto";

/** Assina o corpo de um evento com HMAC-SHA256 e devolve o resultado em hexadecimal. */
export function signWebhook(secret: string, rawBody: string | Buffer): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

/** Confere se a assinatura recebida corresponde ao corpo, byte a byte como ele chegou. */
export function isValidSignature(secret: string, rawBody: Buffer, received: string): boolean {
  const expected = Buffer.from(signWebhook(secret, rawBody));
  const actual = Buffer.from(received);
  // Uma comparação com `===` termina no primeiro caractere diferente, e esse tempo daria pistas da
  // assinatura correta. O timingSafeEqual exige tamanhos iguais.
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
