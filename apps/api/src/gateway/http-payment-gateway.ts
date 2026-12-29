import { z } from "zod";
import { expectedStatusByAction } from "./action-status.js";
import { PaymentGatewayError } from "./errors.js";
import type {
  CreatedPixPayment,
  CreatePixPaymentInput,
  PaymentGateway,
  SimulatedStatus,
  SimulationAction,
} from "./payment-gateway.js";

export interface HttpPaymentGatewayOptions {
  baseUrl: string;
  token: string;
  timeoutMs: number;
}

/** Fala com o gateway por HTTP. Serve para o mock e para o original: só mudam as opções. */
export class HttpPaymentGateway implements PaymentGateway {
  readonly #baseUrl: string;
  readonly #token: string;
  readonly #timeoutMs: number;

  constructor({ baseUrl, token, timeoutMs }: HttpPaymentGatewayOptions) {
    this.#baseUrl = baseUrl.replace(/\/+$/, "");
    this.#token = token;
    this.#timeoutMs = timeoutMs;
  }

  async createPixPayment({
    amountInCents,
    reference,
  }: CreatePixPaymentInput): Promise<CreatedPixPayment> {
    // O gateway recebe reais. No resto da loja, dinheiro é sempre centavos.
    const amount = amountInCents / 100;

    const payment = await this.#post(
      "/payments",
      { amount, currency: "BRL", reference, method: "pix" },
      z.object({
        id: z.string().startsWith("payments_"),
        status: z.literal("pending"),
        amount: z.literal(amount),
        reference: z.literal(reference),
        pix_code: z.string().min(1),
      }),
    );

    return { gatewayPaymentId: payment.id, pixCode: payment.pix_code };
  }

  async simulate(
    gatewayPaymentId: string,
    action: SimulationAction,
  ): Promise<SimulatedStatus> {
    // As ações não devolvem valor nem referência, então só há ID e status para conferir.
    const payment = await this.#post(
      `/payments/${encodeURIComponent(gatewayPaymentId)}/${action}`,
      {},
      z.object({
        id: z.literal(gatewayPaymentId),
        status: z.literal(expectedStatusByAction[action]),
      }),
    );

    return payment.status;
  }

  async #post<T>(path: string, body: object, schema: z.ZodType<T>): Promise<T> {
    const { httpStatus, text } = await this.#send(path, body);

    // O corpo dos erros não é lido: no 429, por exemplo, o formato não é definido pelo gateway.
    if (httpStatus === 429 || httpStatus >= 500) {
      throw new PaymentGatewayError(
        "unavailable",
        `Gateway respondeu ${httpStatus}`,
        {
          httpStatus,
        },
      );
    }
    if (httpStatus >= 400) {
      throw new PaymentGatewayError(
        "rejected",
        `Gateway recusou com ${httpStatus}`,
        {
          httpStatus,
        },
      );
    }

    const result = schema.safeParse(parseJson(text));
    if (!result.success) {
      const fields = result.error.issues.map(
        (issue) => issue.path.join(".") || "corpo",
      );
      throw new PaymentGatewayError(
        "invalid_response",
        `Resposta inesperada do gateway em: ${fields.join(", ")}`,
        { httpStatus },
      );
    }
    return result.data;
  }

  async #send(
    path: string,
    body: object,
  ): Promise<{ httpStatus: number; text: string }> {
    try {
      const response = await fetch(`${this.#baseUrl}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.#token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
      // Ler o corpo aqui dentro mantém essa etapa sob o mesmo limite de tempo.
      return { httpStatus: response.status, text: await response.text() };
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new PaymentGatewayError(
          "timeout",
          `Gateway não respondeu em ${this.#timeoutMs} ms`,
          {
            cause: error,
          },
        );
      }
      throw new PaymentGatewayError(
        "unavailable",
        "Falha de rede ao chamar o gateway",
        {
          cause: error,
        },
      );
    }
  }
}

/** Devolve `undefined` se o texto não for JSON, para a validação tratar tudo em um só lugar. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
