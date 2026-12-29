import type { JsonObject } from "swagger-ui-express";

// Escrito à mão. Ao mudar uma rota, atualize aqui: os testes só conferem se as rotas existem.

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object) => ({ "application/json": { schema } });
const ok = (description: string, schema: string) => ({ description, content: json(ref(schema)) });
const error = (description: string) => ({ description, content: json(ref("Error")) });
const body = (schema: string) => ({ required: true, content: json(ref(schema)) });

const uuid = { type: "string", format: "uuid" };
const slug = {
  type: "string",
  description: "Nome curto e fixo, usado pela interface para escolher a capa",
  example: "guia-pratico-de-git",
};
const cents = { type: "integer", minimum: 1, description: "Valor em centavos", example: 3990 };
const email = { type: "string", format: "email", maxLength: 254, example: "ana@example.com" };
const paymentStatus = {
  type: "string",
  enum: ["pending", "approved", "declined", "failed", "cancelled", "expired"],
};
const orderStatus = { type: "string", enum: ["pending_payment", "paid", "cancelled"] };

const idParam = { name: "id", in: "path", required: true, schema: uuid };
const pageParams = [
  {
    name: "page",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 10_000, default: 1 },
  },
  {
    name: "pageSize",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 50, default: 12 },
  },
];

const requiresSession = [{ session: [] }];
const unauthenticated = error("`unauthenticated`: sem sessão ou sessão expirada");
const invalidRequest = error("`invalid_request`: ID ou query inválidos");
const invalidBody = error("`validation_error`: campos inválidos, listados em `details`");

const orderProperties = {
  id: uuid,
  status: orderStatus,
  amountCents: { ...cents, description: "Preço do produto no momento da compra, em centavos" },
  createdAt: { type: "string", format: "date-time" },
  product: {
    type: "object",
    required: ["id", "slug", "name"],
    properties: { id: uuid, slug, name: { type: "string" } },
  },
};
const orderRequired = Object.keys(orderProperties);

function page(itemSchema: string) {
  return {
    type: "object",
    required: ["items", "page", "pageSize", "total"],
    properties: {
      items: { type: "array", items: ref(itemSchema) },
      page: { type: "integer" },
      pageSize: { type: "integer" },
      total: { type: "integer", description: "Total em todas as páginas" },
    },
  };
}

/** Descrição da API no formato OpenAPI, exibida em `/docs`. */
export const openApiDocument: JsonObject = {
  openapi: "3.0.3",
  info: {
    title: "API da loja de produtos digitais",
    version: "0.1.0",
    description:
      "Todas as rotas podem responder 429 `too_many_requests` e 500 `internal_error`, no mesmo formato dos demais erros. Só `/health` não tem limite de requisições.",
  },
  tags: [{ name: "Autenticação" }, { name: "Produtos" }, { name: "Pedidos" }, { name: "Pagamentos" }, { name: "Serviço" }],
  paths: {
    "/health": {
      get: {
        tags: ["Serviço"],
        summary: "Informa se a API está no ar",
        responses: { 200: ok("No ar", "Health") },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Autenticação"],
        summary: "Cadastra um usuário e abre a sessão",
        requestBody: body("RegisterInput"),
        responses: {
          201: ok("Usuário criado. O cookie `session` vai no header Set-Cookie", "User"),
          409: error("`email_already_registered`"),
          422: invalidBody,
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Autenticação"],
        summary: "Abre a sessão",
        requestBody: body("LoginInput"),
        responses: {
          200: ok("Sessão aberta. O cookie `session` vai no header Set-Cookie", "User"),
          401: error("`invalid_credentials`: e-mail ou senha incorretos"),
          422: invalidBody,
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Autenticação"],
        summary: "Encerra a sessão atual",
        responses: { 204: { description: "Sessão encerrada, ou já não havia sessão" } },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Autenticação"],
        summary: "Mostra o usuário logado",
        security: requiresSession,
        responses: { 200: ok("Usuário da sessão", "User"), 401: unauthenticated },
      },
    },
    "/products": {
      get: {
        tags: ["Produtos"],
        summary: "Lista os produtos ativos, em ordem alfabética",
        parameters: pageParams,
        responses: { 200: ok("Uma página de produtos", "ProductPage"), 400: invalidRequest },
      },
    },
    "/products/{id}": {
      get: {
        tags: ["Produtos"],
        summary: "Mostra um produto ativo",
        parameters: [idParam],
        responses: {
          200: ok("Produto", "Product"),
          400: invalidRequest,
          404: error("`product_not_found`: não existe ou está inativo"),
        },
      },
    },
    "/orders": {
      post: {
        tags: ["Pedidos"],
        summary: "Cria um pedido",
        description: "O valor vem do banco. Preço ou status enviados no corpo são ignorados.",
        security: requiresSession,
        requestBody: body("OrderInput"),
        responses: {
          201: ok("Pedido criado", "Order"),
          401: unauthenticated,
          404: error("`product_not_found`: não existe ou está inativo"),
          422: invalidBody,
        },
      },
      get: {
        tags: ["Pedidos"],
        summary: "Lista os pedidos do usuário, do mais recente ao mais antigo",
        security: requiresSession,
        parameters: [{ name: "status", in: "query", schema: orderStatus }, ...pageParams],
        responses: {
          200: ok("Uma página de pedidos", "OrderPage"),
          400: invalidRequest,
          401: unauthenticated,
        },
      },
    },
    "/orders/{id}": {
      get: {
        tags: ["Pedidos"],
        summary: "Mostra um pedido do usuário e o último pagamento",
        security: requiresSession,
        parameters: [idParam],
        responses: {
          200: ok("Pedido", "Order"),
          400: invalidRequest,
          401: unauthenticated,
          404: error("`order_not_found`: não existe ou é de outra pessoa"),
        },
      },
    },
    "/orders/{id}/payments": {
      post: {
        tags: ["Pagamentos"],
        summary: "Cria o pagamento Pix de um pedido",
        description:
          "Não recebe corpo: o valor vem do pedido. Após 502 `gateway_unavailable` ou 504, repita a mesma chave para tentar de novo. Após `payment_failed`, use uma chave nova.",
        security: requiresSession,
        parameters: [
          idParam,
          {
            name: "Idempotency-Key",
            in: "header",
            required: true,
            description: "Identifica a tentativa. Repetir a chave devolve o mesmo pagamento",
            schema: uuid,
          },
        ],
        responses: {
          200: ok("Chave repetida: o pagamento que já existia", "Payment"),
          201: ok("Pagamento criado", "Payment"),
          400: error("`invalid_request`: ID ou `Idempotency-Key` ausente ou inválido"),
          401: unauthenticated,
          404: error("`order_not_found`: não existe ou é de outra pessoa"),
          409: error(
            "`payment_pending`: já há um pagamento pendente, informado em `paymentId`. `order_not_payable`: pedido pago ou cancelado. `idempotency_key_reused`: chave usada em outro pedido",
          ),
          502: error(
            "`gateway_unavailable`: resultado desconhecido, o pagamento continua pendente. `payment_failed`: o gateway recusou",
          ),
          504: error("`gateway_timeout`: resultado desconhecido, o pagamento continua pendente"),
        },
      },
    },
    "/payments/{id}": {
      get: {
        tags: ["Pagamentos"],
        summary: "Mostra um pagamento do usuário",
        description: "Lê o banco da loja, sem consultar o gateway, que não guarda estado.",
        security: requiresSession,
        parameters: [idParam],
        responses: {
          200: ok("Pagamento", "Payment"),
          400: invalidRequest,
          401: unauthenticated,
          404: error("`payment_not_found`: não existe ou é de outra pessoa"),
        },
      },
    },
    "/sandbox/payments/{id}/simulate": {
      post: {
        tags: ["Pagamentos"],
        summary: "Simula o desfecho de um pagamento",
        description:
          "Só existe com `PAYMENT_SANDBOX_CONTROLS=true`. `approve` leva o pedido a `paid` e `cancel`, a `cancelled`. `decline` e `expire` permitem nova tentativa. Repetir a mesma ação não tem efeito.",
        security: requiresSession,
        parameters: [idParam],
        requestBody: body("SimulationInput"),
        responses: {
          200: ok("Pagamento com o status final", "Payment"),
          400: invalidRequest,
          401: unauthenticated,
          404: error("`payment_not_found`: não existe ou é de outra pessoa"),
          409: error(
            "`payment_already_final`: terminou em outro status. `payment_not_confirmed`: o gateway ainda não confirmou a criação",
          ),
          422: invalidBody,
          502: error("`gateway_unavailable` ou `simulation_failed`: o pagamento não muda"),
          504: error("`gateway_timeout`: o pagamento não muda"),
        },
      },
    },
    "/webhooks/payments": {
      post: {
        tags: ["Pagamentos"],
        summary: "Recebe um evento de pagamento assinado",
        description:
          "Formato e assinatura definidos por este projeto, porque o gateway não documenta eventos. Repetir um evento não tem efeito.",
        parameters: [
          {
            name: "X-Webhook-Signature",
            in: "header",
            required: true,
            description: "HMAC-SHA256 do corpo bruto, em hexadecimal",
            schema: { type: "string" },
          },
        ],
        requestBody: body("PaymentEvent"),
        responses: {
          200: ok("Evento aplicado, ou já aplicado antes", "WebhookReceipt"),
          400: error("`invalid_json`"),
          401: error("`invalid_signature`: ausente ou não corresponde ao corpo"),
          404: error("`payment_not_found`"),
          409: error("`payment_already_final`: terminou em outro status"),
          422: invalidBody,
        },
      },
    },
  },
  components: {
    securitySchemes: { session: { type: "apiKey", in: "cookie", name: "session" } },
    schemas: {
      Health: {
        type: "object",
        required: ["status"],
        properties: { status: { type: "string", enum: ["ok"] } },
      },
      RegisterInput: {
        type: "object",
        required: ["email", "password"],
        properties: { email, password: { type: "string", minLength: 8, maxLength: 128 } },
      },
      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: { email, password: { type: "string", minLength: 1 } },
      },
      User: {
        type: "object",
        required: ["id", "email"],
        properties: { id: uuid, email },
      },
      Product: {
        type: "object",
        required: ["id", "slug", "name", "description", "priceCents"],
        properties: {
          id: uuid,
          slug,
          name: { type: "string", example: "Guia prático de Git" },
          description: { type: "string" },
          priceCents: cents,
        },
      },
      ProductPage: page("Product"),
      OrderInput: {
        type: "object",
        required: ["productId", "customerName", "customerEmail"],
        properties: {
          productId: uuid,
          customerName: { type: "string", minLength: 1, maxLength: 120, example: "Ana Souza" },
          customerEmail: email,
        },
      },
      OrderSummary: { type: "object", required: orderRequired, properties: orderProperties },
      OrderPage: page("OrderSummary"),
      Order: {
        type: "object",
        required: [...orderRequired, "payment"],
        properties: {
          ...orderProperties,
          payment: {
            type: "object",
            nullable: true,
            description: "Último pagamento, ou `null` se ainda não houver",
            required: ["id", "status", "pixCode"],
            properties: {
              id: uuid,
              status: paymentStatus,
              pixCode: { type: "string", nullable: true },
            },
          },
        },
      },
      PaymentEvent: {
        type: "object",
        required: ["gatewayPaymentId", "status"],
        properties: {
          gatewayPaymentId: { type: "string", example: "payments_0123456789abcdef" },
          status: {
            type: "string",
            enum: ["approved", "declined", "failed", "cancelled", "expired"],
          },
        },
      },
      WebhookReceipt: {
        type: "object",
        required: ["received"],
        properties: { received: { type: "boolean" } },
      },
      SimulationInput: {
        type: "object",
        required: ["action"],
        properties: {
          action: { type: "string", enum: ["approve", "decline", "cancel", "expire"] },
        },
      },
      Payment: {
        type: "object",
        required: ["id", "orderId", "status", "amountCents", "pixCode", "createdAt"],
        properties: {
          id: uuid,
          orderId: uuid,
          status: paymentStatus,
          amountCents: { ...cents, description: "Valor do pedido, em centavos" },
          pixCode: {
            type: "string",
            nullable: true,
            description: "Código simulado, que não pode ser pago. `null` até o gateway confirmar",
          },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: { type: "string", example: "validation_error" },
              message: { type: "string", example: "Confira os dados." },
              paymentId: { ...uuid, description: "Só em `payment_pending`" },
              details: {
                type: "array",
                description: "Só em erros de validação",
                items: {
                  type: "object",
                  required: ["field", "message"],
                  properties: { field: { type: "string" }, message: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
  },
};
