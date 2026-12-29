/** Ações que o sandbox oferece para simular o desfecho de um pagamento. */
export type SimulationAction = "approve" | "decline" | "cancel" | "expire";

/** Desfechos possíveis de uma simulação. `failed` não está aqui: nenhuma ação leva a ele. */
export type SimulatedStatus = "approved" | "declined" | "cancelled" | "expired";

export interface CreatePixPaymentInput {
  /** Valor em centavos (inteiro). Só a implementação sabe em que unidade o gateway trabalha. */
  amountInCents: number;
  /** Identificador do pagamento na loja, devolvido pelo gateway para conferência. */
  reference: string;
}

/** Pagamento Pix recém-criado no gateway, sempre pendente. */
export interface CreatedPixPayment {
  /** ID gerado pelo gateway, diferente do ID público da loja. */
  gatewayPaymentId: string;
  pixCode: string;
}

/**
 * O que a loja precisa de um gateway de pagamento.
 *
 * Não há consulta de status: o gateway não guarda estado e responde sempre `pending`, então o banco
 * da loja é a única fonte da verdade.
 */
export interface PaymentGateway {
  /**
   * Cria uma cobrança Pix.
   *
   * @throws {PaymentGatewayError} Se o gateway não confirmar a criação.
   */
  createPixPayment(input: CreatePixPaymentInput): Promise<CreatedPixPayment>;

  /**
   * Simula o desfecho de um pagamento e devolve o status resultante.
   *
   * O gateway não verifica o estado anterior. Impedir mudança em estado final é papel da loja.
   *
   * @throws {PaymentGatewayError} Se o gateway não confirmar a ação.
   */
  simulate(gatewayPaymentId: string, action: SimulationAction): Promise<SimulatedStatus>;
}
