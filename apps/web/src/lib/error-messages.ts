const messages: Record<string, string> = {
  // Criados pelo cliente HTTP, quando a resposta não veio da API
  network_error: "Não foi possível conectar. Confira sua internet e tente de novo.",
  api_unavailable: "A loja está fora do ar no momento. Tente de novo em alguns minutos.",

  // Criado pela tela do pedido, quando a falha é do próprio navegador
  browser_error:
    "O navegador não conseguiu concluir a ação. Confira se o endereço começa com https e se os dados do site estão permitidos.",

  // Requisição
  invalid_request: "Este endereço não é válido.",
  validation_error: "Confira os campos destacados.",
  too_many_requests: "Muitas tentativas seguidas. Aguarde um minuto e tente de novo.",

  // Conta
  unauthenticated: "Entre na sua conta para continuar.",
  invalid_credentials: "E-mail ou senha incorretos.",
  email_already_registered: "Este e-mail já tem cadastro. Entre com sua senha.",

  // Produto e pedido
  product_not_found: "Este material não existe ou não está mais à venda.",
  order_not_found: "Pedido não encontrado na sua conta.",
  order_not_payable: "Este pedido já foi pago ou cancelado.",

  // Pagamento
  payment_not_found: "Pagamento não encontrado na sua conta.",
  payment_pending: "Este pedido já tem um pagamento em andamento.",
  payment_already_final: "Este pagamento já foi encerrado.",
  payment_not_confirmed: "O Pix ainda não foi gerado. Tente gerar de novo.",
  payment_failed: "Não foi possível gerar o Pix. Faça uma nova tentativa.",
  gateway_timeout: "O Pix está demorando para ser gerado. Tente de novo.",
  gateway_unavailable: "O serviço de pagamento não respondeu. Tente de novo.",
  simulation_failed: "A simulação não foi aceita. Tente de novo.",
};

/** Mensagem em português para um código de erro. Um código sem tradução recebe um texto geral. */
export function getErrorMessage(code: string): string {
  return messages[code] ?? "Algo deu errado. Tente de novo.";
}
