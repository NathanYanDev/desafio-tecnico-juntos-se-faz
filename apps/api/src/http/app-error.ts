export interface ErrorDetail {
  /** Caminho do campo na requisição, como `customerEmail`. */
  field: string;
  message: string;
}

/**
 * Erro previsto, que vira resposta HTTP no formato padrão da API.
 *
 * `message` e `details` chegam ao cliente: não inclua dados internos neles. `code` é estável e serve
 * para a interface decidir o que fazer.
 */
export class AppError extends Error {
  override readonly name = "AppError";

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: ErrorDetail[],
    /** Pagamento que a interface deve retomar, quando o erro é causado por ele. */
    readonly paymentId?: string,
  ) {
    super(message);
  }
}
