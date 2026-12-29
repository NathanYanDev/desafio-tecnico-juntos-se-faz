/**
 * Motivo da falha ao falar com o gateway:
 *
 * - `timeout`: não respondeu a tempo. O resultado é desconhecido.
 * - `unavailable`: erro de rede, 429 ou 5xx. O resultado também é desconhecido.
 * - `rejected`: demais 4xx. O gateway recusou a requisição.
 * - `invalid_response`: respondeu com sucesso, mas com dados diferentes dos esperados.
 */
export type PaymentGatewayErrorReason = "timeout" | "unavailable" | "rejected" | "invalid_response";

interface PaymentGatewayErrorOptions extends ErrorOptions {
  /** Status HTTP da resposta, quando houve uma. */
  httpStatus?: number;
}

/**
 * Falha na comunicação com o gateway. Quem chama decide o que fazer a partir de `reason`, sem
 * conhecer detalhes de HTTP.
 */
export class PaymentGatewayError extends Error {
  override readonly name = "PaymentGatewayError";
  readonly httpStatus: number | undefined;

  constructor(
    readonly reason: PaymentGatewayErrorReason,
    message: string,
    options: PaymentGatewayErrorOptions = {},
  ) {
    super(message, options);
    this.httpStatus = options.httpStatus;
  }
}
