import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { AppError } from "../../src/http/app-error.js";
import { handleError } from "../../src/http/handle-error.js";
import { requestLogger } from "../../src/http/request-logger.js";
import { captureLogs } from "../helpers/log-capture.js";

/** App mínimo em que toda requisição falha com o erro informado. */
async function requestFailingWith(error: unknown) {
  const { logger, lines } = captureLogs();
  const app = express();
  app.use(requestLogger(logger));
  app.get("/", () => {
    throw error;
  });
  app.use(handleError);
  return { response: await request(app).get("/"), log: JSON.parse(lines[0]!) };
}

describe("handleError", () => {
  it("devolve status, código, mensagem e detalhes de um erro previsto", async () => {
    const details = [{ field: "customerEmail", message: "E-mail inválido" }];

    const { response, log } = await requestFailingWith(
      new AppError(422, "validation_error", "Dados inválidos.", details),
    );

    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      error: { code: "validation_error", message: "Dados inválidos.", details },
    });
    expect(log).not.toHaveProperty("err");
  });

  it("esconde do cliente e do log a mensagem de um erro inesperado", async () => {
    const error = Object.assign(new Error("Falha ao gravar\n  email: ana@example.com"), {
      code: "P2002",
    });

    const { response, log } = await requestFailingWith(error);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: "internal_error", message: expect.any(String) },
    });
    expect(JSON.stringify(log)).not.toContain("ana@example.com");
    expect(log).toMatchObject({
      level: 50,
      err: { type: "Error", code: "P2002", stack: expect.stringContaining("handle-error.test.ts") },
    });
  });
});
