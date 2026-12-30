// Os testes comparam estes exemplos com as respostas da API, para a documentação não ficar para trás.

const orderId = "c92dc2f0-3747-4219-b89a-9882afc924bb";
const paymentId = "28db3612-ca38-4cd0-b707-5efb443bb55e";
const createdAt = "2026-12-30T17:55:51.858Z";
const pixCode = "SIMULATED_PIX_NOT_PAYABLE_payments_0123456789abcdef";

const product = {
  id: "1352e363-cd3b-4712-ae74-eafc1441af54",
  slug: "guia-pratico-de-git",
  name: "Guia prático de Git",
  description: "E-book com os comandos do dia a dia e formas de desfazer erros.",
  priceCents: 3990,
};

const orderSummary = {
  id: orderId,
  status: "pending_payment",
  amountCents: 3990,
  createdAt,
  product: { id: product.id, slug: product.slug, name: product.name },
};

const payment = {
  id: paymentId,
  orderId,
  status: "pending",
  amountCents: 3990,
  pixCode,
  createdAt,
};

/** Corpos de requisição e de resposta de uma compra que dá certo. */
export const examples = {
  credentials: { email: "ana@example.com", password: "senha-segura" },
  user: { id: "e582c5eb-46de-418e-b906-0a3a64a6a452", email: "ana@example.com" },
  product,
  productPage: { items: [product], page: 1, pageSize: 12, total: 1 },
  orderInput: {
    productId: product.id,
    customerName: "Ana Souza",
    customerEmail: "ana@example.com",
  },
  newOrder: { ...orderSummary, payment: null },
  paidOrder: {
    ...orderSummary,
    status: "paid",
    payment: { id: paymentId, status: "approved", pixCode },
  },
  orderPage: { items: [orderSummary], page: 1, pageSize: 12, total: 1 },
  payment,
  approvedPayment: { ...payment, status: "approved" },
  simulation: { action: "approve" },
  paymentEvent: { gatewayPaymentId: "payments_0123456789abcdef", status: "approved" },
};

/** Mensagem de cada código de erro. */
export const errorMessages = {
  email_already_registered: "Este e-mail já está cadastrado.",
  gateway_timeout: "O pagamento demorou a responder. Tente de novo.",
  gateway_unavailable: "Pagamento indisponível. Tente de novo.",
  idempotency_key_reused: "Esta Idempotency-Key já foi usada em outro pedido.",
  invalid_credentials: "E-mail ou senha incorretos.",
  invalid_json: "O corpo da requisição não é um JSON válido.",
  invalid_request: "Requisição inválida.",
  invalid_signature: "Assinatura ausente ou inválida.",
  order_not_found: "Pedido não encontrado.",
  order_not_payable: "Este pedido já foi pago ou cancelado.",
  payment_already_final: "Este pagamento já foi encerrado.",
  payment_failed: "Não foi possível gerar o Pix.",
  payment_not_confirmed:
    "O gateway ainda não confirmou este pagamento. Repita a criação com a mesma chave.",
  payment_not_found: "Pagamento não encontrado.",
  payment_pending: "Este pedido já tem um pagamento pendente.",
  product_not_found: "Produto não encontrado.",
  simulation_failed: "O gateway não aceitou a simulação.",
  unauthenticated: "Entre na sua conta para continuar.",
  validation_error: "Confira os dados.",
};

export type ErrorCode = keyof typeof errorMessages;

/** Corpo de um erro. `extra` são os campos que só alguns têm, como `details`. */
export function errorExample(code: ErrorCode, extra: object = {}) {
  return { error: { code, message: errorMessages[code], ...extra } };
}

/** Pagamento informado no erro `payment_pending`. */
export const pendingPayment = { paymentId };
