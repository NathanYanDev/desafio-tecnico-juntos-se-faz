import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Request } from "express";
import type { Logger } from "pino";
import { pinoHttp, type HttpLogger } from "pino-http";
import { PaymentGatewayError } from "../gateway/errors.js";

/**
 * Registra cada requisição com um ID, devolvido também no header `X-Request-Id`.
 *
 * Os serializers escolhem o que entra no log, em vez de remover o que é sensível: assim, um header ou
 * campo novo não vaza por esquecimento.
 */
export function requestLogger(logger: Logger): HttpLogger {
  return pinoHttp({
    logger,
    // Sempre gerado aqui: um ID vindo do cliente poderia ser repetido ou conter dados pessoais.
    genReqId: (_req: IncomingMessage, res: ServerResponse) => {
      const id = randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },
    // Por padrão, o pino-http registraria um 500 como `info`.
    customLogLevel: (_req, res) => (res.statusCode >= 500 ? "error" : "info"),
    // Sem isto, o pino-http entregaria aos serializers uma versão já processada dos objetos.
    wrapSerializers: false,
    serializers: {
      req: (req: Request) => ({
        id: req.id,
        method: req.method,
        // Sem a query, que pode ter dados digitados pelo usuário.
        path: (req.originalUrl ?? req.url).split("?")[0],
      }),
      res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
      err: serializeError,
    },
  });
}

/**
 * Omite a mensagem do erro, porque as do Prisma e do PostgreSQL podem conter os valores gravados,
 * como nome e e-mail. Tipo, código e stack bastam para localizar o problema.
 */
function serializeError(error: unknown) {
  if (!(error instanceof Error)) return { type: typeof error };
  return {
    type: error.name,
    code: (error as { code?: unknown }).code,
    // Diferencia, por exemplo, uma queda de rede de um 429, que têm a mesma resposta para o cliente.
    gateway:
      error.cause instanceof PaymentGatewayError
        ? { reason: error.cause.reason, httpStatus: error.cause.httpStatus }
        : undefined,
    // A mensagem também aparece no começo da stack, então só as linhas de chamada são mantidas.
    stack: error.stack?.split("\n").filter((line) => /^\s+at .+:\d+:\d+\)?$/.test(line)).join("\n"),
  };
}
