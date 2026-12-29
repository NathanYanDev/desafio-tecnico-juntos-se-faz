import type {
  Order,
  OrderStatus,
  OrderSummary,
  Page,
  Payment,
  Product,
  SimulationAction,
  User,
} from "./api-types";
import { getErrorMessage } from "./error-messages";

export interface FieldError {
  field: string;
  message: string;
}

/** Falha em uma chamada à API. `message` está em português e pode ser mostrada na tela. */
export class ApiError extends Error {
  override readonly name = "ApiError";

  constructor(
    /** Código estável, para a tela decidir o que fazer. */
    readonly code: string,
    /** Campos inválidos, em `validation_error`. */
    readonly fields: FieldError[] = [],
    /** Pagamento a retomar, em `payment_pending`. */
    readonly paymentId?: string,
  ) {
    super(getErrorMessage(code));
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: object;
  headers?: Record<string, string>;
  signal?: AbortSignal | undefined;
}

/**
 * Faz uma chamada à API e devolve o corpo da resposta.
 *
 * Os tipos não são conferidos em tempo de execução: quem garante o formato são os testes da API.
 *
 * @throws {ApiError} Em qualquer falha, exceto o cancelamento pedido por `signal`.
 */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, headers, signal } = options;
  // No servidor não há domínio para completar "/api", então a chamada vai direto à API.
  const baseUrl = typeof window === "undefined" ? process.env.API_URL : "/api";

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { ...(body && { "Content-Type": "application/json" }), ...headers },
      body: body ? JSON.stringify(body) : null,
      signal: signal ?? null,
      // Status de pedido e pagamento não podem vir de cache.
      cache: "no-store",
    });
    text = await response.text();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError("network_error");
  }

  const data = parseJson(text);
  if (response.ok) return data as T;

  const error = (data as { error?: { code?: string; details?: FieldError[]; paymentId?: string } })
    ?.error;
  // Com a API fora do ar, quem responde é o Next, sem o formato de erro dela.
  if (!error?.code) throw new ApiError("api_unavailable");
  throw new ApiError(error.code, error.details, error.paymentId);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Cadastra uma pessoa e abre a sessão dela. */
export function register(email: string, password: string) {
  return request<User>("/auth/register", { method: "POST", body: { email, password } });
}

/** Abre a sessão. */
export function login(email: string, password: string) {
  return request<User>("/auth/login", { method: "POST", body: { email, password } });
}

/** Encerra a sessão. */
export function logout() {
  return request<void>("/auth/logout", { method: "POST" });
}

/** Devolve a pessoa logada. Falha com `unauthenticated` se não houver sessão. */
export function getCurrentUser(signal?: AbortSignal) {
  return request<User>("/auth/me", { signal });
}

/** Lista os produtos à venda. */
export function listProducts(page = 1) {
  return request<Page<Product>>(`/products?page=${page}`);
}

/** Busca um produto à venda. */
export function getProduct(id: string) {
  return request<Product>(`/products/${encodeURIComponent(id)}`);
}

/** Cria um pedido. O preço é definido pela API. */
export function createOrder(input: {
  productId: string;
  customerName: string;
  customerEmail: string;
}) {
  return request<Order>("/orders", { method: "POST", body: input });
}

/** Lista os pedidos da pessoa logada, do mais recente ao mais antigo. */
export function listOrders(query: { page: number; status?: OrderStatus }, signal?: AbortSignal) {
  const params = new URLSearchParams({ page: String(query.page) });
  if (query.status) params.set("status", query.status);
  return request<Page<OrderSummary>>(`/orders?${params}`, { signal });
}

/** Busca um pedido da pessoa logada. */
export function getOrder(id: string, signal?: AbortSignal) {
  return request<Order>(`/orders/${encodeURIComponent(id)}`, { signal });
}

/** Gera o Pix de um pedido. Repetir a chave devolve o mesmo pagamento. */
export function createPayment(orderId: string, idempotencyKey: string) {
  return request<Payment>(`/orders/${encodeURIComponent(orderId)}/payments`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

/** Busca um pagamento da pessoa logada. */
export function getPayment(id: string, signal?: AbortSignal) {
  return request<Payment>(`/payments/${encodeURIComponent(id)}`, { signal });
}

/** Simula o desfecho de um pagamento. A rota só existe com os controles do sandbox ligados. */
export function simulatePayment(id: string, action: SimulationAction) {
  return request<Payment>(`/sandbox/payments/${encodeURIComponent(id)}/simulate`, {
    method: "POST",
    body: { action },
  });
}
