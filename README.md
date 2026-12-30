# Loja de produtos digitais

Loja simples com checkout via Pix simulado, feita para o desafio técnico de Desenvolvedor Full Stack
Júnior da Juntos se Faz.

> Projeto em desenvolvimento.

## Estrutura

| Pasta               | Conteúdo                                |
| ------------------- | --------------------------------------- |
| `apps/web`          | Site da loja                            |
| `apps/api`          | API da loja                             |
| `apps/gateway-mock` | Simulação local do gateway de pagamento |

## Pagamento simulado

Nenhum pagamento é real. O acesso ao sandbox oficial exigia pagamento, por isso optei por uma
simulação. O projeto utiliza um mock baseado na [documentação pública do gateway](https://www.juntosefaz.com.br/gateway/docs).

Limitação: a integração não foi testada contra o sandbox oficial.

### Mock do gateway

Fica em `http://localhost:4010/gateway/api/v1` e, como o original, não guarda estado. Implementa só o
que a loja usa: criar e consultar pagamento, as ações `approve`, `decline`, `cancel` e `expire`, e
`/health`. As demais rotas do gateway original respondem 404.

Para testar falhas, defina `MOCK_SCENARIO` no `.env` e reinicie o mock:

| Valor         | Resposta em `/payments`   |
| ------------- | ------------------------- |
| `normal`      | Segue a documentação      |
| `timeout`     | Não responde              |
| `error`       | 500 `request_error`       |
| `unavailable` | 503 `sandbox_unavailable` |
| `rate_limit`  | 429, sem corpo JSON       |

## Requisitos

- Node.js 22.13 ou superior (22, 24 ou 26)
- pnpm 11
- Docker com Docker Compose, para o PostgreSQL

## Instalação

```bash
pnpm install
cp .env.example .env
```

As variáveis de ambiente estão explicadas no próprio `.env.example`.

### Banco de dados

```bash
docker compose up -d --wait
```

Sobe um PostgreSQL 17 em `localhost:5432` e espera até ele aceitar conexões. Os dados ficam em um
volume e continuam lá depois de `docker compose down`. Para apagá-los, use `docker compose down -v`.

Com o banco no ar, crie as tabelas e cadastre os produtos de demonstração:

```bash
pnpm --filter @loja/api db:deploy
pnpm --filter @loja/api db:seed
```

Os testes da API também precisam do PostgreSQL no ar. Eles usam um banco próprio, `loja_test`, criado
e recriado automaticamente. Para usar outro servidor, defina `TEST_DATABASE_URL` no ambiente; o nome
do banco precisa terminar em `_test`.

### Execução

```bash
pnpm dev
```

Sobe os três serviços:

| Serviço         | Endereço                                               |
| --------------- | ------------------------------------------------------ |
| Site            | `http://localhost:3000`                                |
| API             | `http://localhost:4000`, com a documentação em `/docs` |
| Mock do gateway | `http://localhost:4010/gateway/api/v1`                 |

Para comprar, escolha um material, crie uma conta e gere o Pix. Na tela do pedido, o painel "Simulador
sandbox" faz o papel do banco: aprova, recusa, expira ou cancela o pagamento.

## Site

| Tela                    | O que faz                                                               |
| ----------------------- | ----------------------------------------------------------------------- |
| `/`                     | Catálogo                                                                |
| `/produtos/[id]`        | Detalhes de um material                                                 |
| `/entrar`, `/cadastro`  | Login e cadastro. Depois, voltam à tela de origem                       |
| `/checkout/[productId]` | Pede nome e e-mail e cria o pedido. Exige login                         |
| `/pedidos/[id]`         | Gera o Pix, acompanha o pagamento e permite nova tentativa. Exige login |
| `/pedidos`              | Histórico, com filtro por status e paginação. Exige login               |

- **Comunicação com a API:** o navegador chama `/api/*` no endereço do próprio site, e o Next encaminha
  para a API. Assim o cookie de sessão é da mesma origem. O catálogo e os detalhes são montados no
  servidor, que chama a API direto.
- **Tentativas de pagamento:** a `Idempotency-Key` é guardada no navegador antes da chamada e repetida
  até a tentativa terminar. Recarregar a página ou tentar de novo após uma falha retoma o mesmo
  pagamento.
- **Status:** enquanto o pagamento está pendente, a tela consulta a API a cada 3 segundos.
- **Simulador:** só aparece com `PAYMENT_SANDBOX_CONTROLS=true`, a mesma variável que liga a rota na API.

## Rotas da API

| Rota                                  | O que faz                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| `GET /health`                         | Informa se a API está no ar                                                    |
| `POST /auth/register`                 | Cadastra com `email` e `password` e já abre a sessão                           |
| `POST /auth/login`                    | Abre a sessão                                                                  |
| `POST /auth/logout`                   | Encerra a sessão atual                                                         |
| `GET /auth/me`                        | Mostra o usuário logado                                                        |
| `GET /products`                       | Lista os produtos ativos. Aceita `page` e `pageSize` (padrão 12, máximo 50)    |
| `GET /products/:id`                   | Mostra um produto ativo                                                        |
| `POST /orders`                        | Cria um pedido com `productId`, `customerName` e `customerEmail`. Exige login  |
| `GET /orders`                         | Lista os pedidos do usuário. Aceita `status`, `page` e `pageSize`. Exige login |
| `GET /orders/:id`                     | Mostra um pedido do usuário e o último pagamento. Exige login                  |
| `POST /orders/:id/payments`           | Cria o pagamento Pix do pedido. Exige login e `Idempotency-Key`                |
| `GET /payments/:id`                   | Mostra um pagamento do usuário, lido do banco. Exige login                     |
| `POST /sandbox/payments/:id/simulate` | Simula o desfecho do pagamento com `action`. Exige login                       |
| `POST /webhooks/payments`             | Recebe um evento de pagamento. Exige assinatura                                |

Preços são sempre em centavos. A sessão fica em um cookie `httpOnly` e dura 7 dias.

### Criação do pagamento

`POST /orders/:id/payments` não recebe corpo: o valor vem do pedido. O header `Idempotency-Key`, um
UUID, identifica a tentativa.

| Situação                                     | Resposta                                      |
| -------------------------------------------- | --------------------------------------------- |
| Chave nova                                   | 201 com o código Pix                          |
| Chave repetida no mesmo pedido               | 200 com o mesmo pagamento                     |
| Chave usada em outro pedido                  | 409 `idempotency_key_reused`                  |
| Outro pagamento pendente no pedido           | 409 `payment_pending`, com o `paymentId` dele |
| Pedido pago ou cancelado                     | 409 `order_not_payable`                       |
| Gateway sem resposta                         | 504 `gateway_timeout`                         |
| Erro de rede, 429 ou 5xx do gateway          | 502 `gateway_unavailable`                     |
| Gateway recusou ou respondeu dados inválidos | 502 `payment_failed`                          |

Em `gateway_timeout` e `gateway_unavailable`, a cobrança pode ter sido criada. Por isso o pagamento
continua pendente, e repetir a mesma chave tenta de novo. Em `payment_failed`, o pagamento é encerrado
e o pedido aceita uma chave nova.

### Simulação do pagamento

`POST /sandbox/payments/:id/simulate` só existe com `PAYMENT_SANDBOX_CONTROLS=true`. A API pede a ação
ao gateway e grava o status que ele devolver:

| `action`  | Pagamento   | Pedido                                    |
| --------- | ----------- | ----------------------------------------- |
| `approve` | `approved`  | `paid`                                    |
| `decline` | `declined`  | `pending_payment`, permite nova tentativa |
| `cancel`  | `cancelled` | `cancelled`                               |
| `expire`  | `expired`   | `pending_payment`, permite nova tentativa |

Repetir a mesma ação não tem efeito. Outra ação em um pagamento já encerrado responde 409
`payment_already_final`. Se o gateway falhar, o pagamento não muda.

### Webhook de pagamento

A documentação do gateway não define envio de eventos nem assinatura. O endereço, o formato e a
assinatura abaixo são deste projeto, e o mock não envia eventos.

`POST /webhooks/payments` recebe o ID do pagamento no gateway e o status final (`approved`,
`declined`, `failed`, `cancelled` ou `expired`):

```json
{ "gatewayPaymentId": "payments_0123456789abcdef", "status": "approved" }
```

O header `X-Webhook-Signature` leva o HMAC-SHA256 do corpo bruto, em hexadecimal, calculado com
`PAYMENT_WEBHOOK_SECRET`. O efeito no pedido é o mesmo da simulação, e `failed` também permite nova
tentativa. Repetir um evento não tem efeito.

Para enviar um evento à API local, use o ID que aparece no fim do `pixCode`:

```bash
pnpm --filter @loja/api webhook:send payments_0123456789abcdef approved
```

## Erros da API

Todos seguem o mesmo formato. `details` só aparece em erros de validação, e
`paymentId`, em `payment_pending`:

```json
{ "error": { "code": "route_not_found", "message": "Rota não encontrada." } }
```

Cada resposta traz um `X-Request-Id`, que também aparece no log da requisição.

## Scripts

| Comando          | O que faz                                   |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Sobe os serviços em modo de desenvolvimento |
| `pnpm test`      | Roda os testes de todos os apps             |
| `pnpm typecheck` | Verifica os tipos de todos os apps          |

Banco de dados, com `pnpm --filter @loja/api <comando>`:

| Comando      | O que faz                                              |
| ------------ | ------------------------------------------------------ |
| `db:deploy`  | Aplica as migrations existentes                        |
| `db:seed`    | Cadastra ou atualiza os produtos de demonstração       |
| `db:migrate` | Cria e aplica uma migration depois de alterar o schema |

Site, com `pnpm --filter @loja/web <comando>`:

| Comando | O que faz                                                  |
| ------- | ---------------------------------------------------------- |
| `build` | Gera a versão de produção. Usa a `API_URL` do `.env`       |
| `start` | Serve a versão gerada. A API e o mock precisam estar no ar |

## Limitações conhecidas

- **Sandbox oficial:** a integração só foi testada com o mock.
- **Cobrança repetida no gateway:** a documentação dele não prevê chave de idempotência. Tentar de novo
  após uma falha, ou enviar a mesma chave em requisições simultâneas, pode criar mais de uma cobrança
  lá. A loja guarda só uma.
- **Pagamento sem confirmação:** se o gateway falhar na criação e a `Idempotency-Key` se perder, o
  pagamento continua pendente e impede novas tentativas no pedido. Não há rotina que o encerre.
- **Pix em outro navegador:** a chave fica no navegador que iniciou o pagamento. Se a criação falhar, só
  ele consegue retomá-la.
- **Pedido repetido:** a criação do pedido não tem chave de idempotência. Se a conexão cair logo após o
  envio e a pessoa tentar de novo, podem ficar dois pedidos sem pagamento.
- **Site fora de HTTPS:** o navegador só cria a chave em HTTPS ou em `localhost`. Abrir o site local pelo
  IP da máquina, em um celular, não permite gerar o Pix. A tela avisa.
- **Resposta inesperada do gateway:** se ele responder com sucesso, mas com dados diferentes dos
  documentados, o pagamento é encerrado como `failed`. A cobrança pode ter sido criada lá, e uma nova
  tentativa criaria outra. Mantê-lo pendente evitaria isso, mas deixaria o pedido preso se o erro se
  repetisse.
- **Limite de requisições compartilhado:** a API aceita 600 requisições por minuto por IP, e 20 somando
  login e cadastro. Sem um proxy confiável configurado em `TRUST_PROXY_HOPS`, todos os visitantes do site
  chegam com o mesmo IP e dividem esses limites. A contagem fica na memória de cada instância da API.
- **Sem conciliação:** a consulta do gateway responde sempre `pending`. Se um evento do webhook se
  perder, a loja não tem como descobrir o status real.
- **Sem expiração automática:** `expired` só chega pela simulação ou pelo webhook.
- **Aprovação tardia:** se um pagamento cancelado ou expirado for aprovado depois, a loja responde 409 e
  mantém o status. Não há estorno.
- **Assinatura sem data:** um evento antigo do webhook pode ser reenviado. Ele não muda um pagamento já
  encerrado.
