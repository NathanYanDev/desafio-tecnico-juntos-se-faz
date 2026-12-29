import { randomBytes } from "node:crypto";
import express, {
  type ErrorRequestHandler,
  type Express,
  type RequestHandler,
  type Response,
} from "express";
import { rateLimit } from "express-rate-limit";
import type { MockConfig, MockScenario } from "./config.js";

/** Mesmo caminho base do gateway original, para que a troca mude só a URL. */
export const basePath = "/gateway/api/v1";

const requestsPerMinute = 120;

const rateLimitMessage = "Too many requests, please try again later.";

// `status` também é aceito pelo gateway, mas quem define o valor da resposta é a API.
const echoedFields = [
  "amount",
  "currency",
  "description",
  "name",
  "email",
  "reference",
  "customer_id",
  "payment_id",
  "order_id",
  "method",
  "quantity",
  "interval",
  "url",
  "reason",
  "metadata",
];

const creationStatuses = ["pending", "approved", "declined", "failed"];

const statusByAction = {
  approve: "approved",
  decline: "declined",
  cancel: "cancelled",
  expire: "expired",
};

function sendError(res: Response, httpStatus: number, code: string): void {
  res.status(httpStatus).json({ error: code });
}

/** Trata corpo ausente como objeto vazio, pois nenhum campo é obrigatório no gateway. */
function toFields(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null
    ? (input as Record<string, unknown>)
    : {};
}

function buildPayment(
  id: string,
  status: string,
  input: Record<string, unknown>,
) {
  const echoed = Object.fromEntries(
    echoedFields
      .filter((field) => Object.hasOwn(input, field))
      .map((field) => [field, input[field]]),
  );

  return {
    ...echoed,
    id,
    type: "payments",
    status,
    environment: "staging",
    simulated: true,
    created_at: new Date().toISOString(),
  };
}

function isValidAmount(amount: unknown): boolean {
  return typeof amount === "number" && Number.isFinite(amount) && amount > 0;
}

function authenticate(token: string | undefined): RequestHandler {
  return (req, res, next) => {
    if (!token) {
      sendError(res, 503, "sandbox_unavailable");
      return;
    }
    if (req.get("authorization") !== `Bearer ${token}`) {
      sendError(res, 401, "invalid_token");
      return;
    }
    next();
  };
}

function applyScenario(scenario: MockScenario): RequestHandler {
  return (_req, res, next) => {
    switch (scenario) {
      case "normal":
        next();
        return;
      case "timeout":
        // Não responde: a conexão fica aberta até o cliente desistir.
        return;
      case "error":
        sendError(res, 500, "request_error");
        return;
      case "unavailable":
        sendError(res, 503, "sandbox_unavailable");
        return;
      case "rate_limit":
        res.status(429).send(rateLimitMessage);
        return;
    }
  };
}

// O Express só reconhece um tratador de erros se ele declarar os quatro parâmetros.
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  // O express.json marca seus erros com o status: 400 (JSON inválido) ou 413 (corpo grande).
  const status =
    error?.status === 400 || error?.status === 413 ? error.status : 500;
  sendError(res, status, "request_error");
};

/**
 * Cria o mock do gateway, sem abrir porta. Assim os testes podem subi-lo em uma porta livre.
 *
 * Segue https://www.juntosefaz.com.br/gateway/docs e, como o original, não guarda estado: as
 * respostas dependem só da requisição atual.
 */
export function createApp({
  token,
  scenario,
}: Pick<MockConfig, "token" | "scenario">): Express {
  const app = express();
  const router = express.Router();

  // A página não define a ordem das verificações. Aqui o limite vem primeiro, por ser por IP, e o
  // token vem antes do corpo e da rota: sem ele, qualquer requisição recebe 401.
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: requestsPerMinute,
      message: rateLimitMessage,
    }),
  );
  router.use(authenticate(token));
  router.use(express.json({ limit: "32kb" }));

  router.get("/health", (_req, res) => {
    res.json({ status: "ok", environment: "staging", simulated: true });
  });

  // Os cenários valem só para pagamentos, para o /health continuar dizendo se o mock está no ar.
  router.use("/payments", applyScenario(scenario));

  router.post("/payments", (req, res) => {
    const input = toFields(req.body);

    // A página só cita "número finito positivo". Texto e null são tratados como inválidos.
    if (Object.hasOwn(input, "amount") && !isValidAmount(input.amount)) {
      sendError(res, 422, "invalid_amount");
      return;
    }

    const id = `payments_${randomBytes(8).toString("hex")}`;
    const status =
      creationStatuses.find((allowed) => allowed === input.status) ?? "pending";
    const payment = buildPayment(id, status, input);

    res
      .status(201)
      .json(
        input.method === "pix"
          ? { ...payment, pix_code: `SIMULATED_PIX_NOT_PAYABLE_${id}` }
          : payment,
      );
  });

  router.get("/payments/:id", (req, res) => {
    res.json(buildPayment(req.params.id, "pending", toFields(req.query)));
  });

  for (const [action, status] of Object.entries(statusByAction)) {
    router.post(`/payments/:id/${action}`, (req, res) => {
      res.json(buildPayment(String(req.params.id), status, toFields(req.body)));
    });
  }

  app.use(basePath, router);
  app.use((_req, res) => {
    sendError(res, 404, "endpoint_not_found");
  });
  app.use(handleError);

  return app;
}
