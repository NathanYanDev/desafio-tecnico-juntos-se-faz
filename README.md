# Loja de produtos digitais

Loja simples com checkout via Pix simulado, feita para o desafio técnico de Desenvolvedor Full Stack
Júnior da Juntos se Faz.

O objetivo é mostrar o caminho completo de uma compra: catálogo, cadastro, pedido, pagamento e
acompanhamento do status, com os dados em banco e as falhas do pagamento tratadas.

## Demonstração

- **Site:** https://estante-loja.vercel.app
- **API:** https://estante-api.vercel.app/health
- **Documentação da API:** https://estante-api.vercel.app/docs

Crie uma conta com qualquer e-mail, inclusive inventado, e use o painel "Simulador sandbox" para aprovar ou
recusar o Pix. Os detalhes estão em [Deploy](#deploy).

## Tecnologias

| Parte           | Tecnologias                                        |
| --------------- | -------------------------------------------------- |
| Site            | Next.js 15, React 19, TypeScript, Tailwind CSS 4   |
| API             | Express 5, TypeScript, Zod, Prisma 7, Pino, Helmet |
| Banco de dados  | PostgreSQL 17                                      |
| Mock do gateway | Express 5, TypeScript                              |
| Testes          | Vitest, Supertest, Testing Library, Playwright     |
| Documentação    | OpenAPI, com Swagger UI, e coleção Bruno           |
| Projeto         | pnpm workspaces, Docker Compose, GitHub Actions    |

## Arquitetura

```mermaid
flowchart LR
  N[Navegador] -->|"/api/*"| W[Site<br>apps/web]
  W -->|encaminha| A[API<br>apps/api]
  A --> B[(PostgreSQL)]
  A -->|HTTP| G[Mock do gateway<br>apps/gateway-mock]
```

| Pasta               | Responsabilidade                                                                  |
| ------------------- | --------------------------------------------------------------------------------- |
| `apps/web`          | Telas. Não acessa o banco nem o gateway                                           |
| `apps/api`          | Regras de negócio, sessão, banco e integração. O token do gateway não vai ao site |
| `apps/gateway-mock` | Simulação local do gateway de pagamento, em um serviço separado                   |

Na API, cada assunto (`auth`, `products`, `orders`, `payments`) tem três camadas: rotas, que validam a
entrada; serviço, com as regras; e repositório, com o acesso ao banco. O gateway fica atrás da interface
`PaymentGateway`, em `apps/api/src/gateway`. Para usar o original no lugar do mock, mudam só
`GATEWAY_BASE_URL` e `GATEWAY_TOKEN`.

## Pagamento simulado

Nenhum pagamento é real. O acesso ao sandbox solicitou pagamento e o edital permite simulação, então o
projeto usa um mock baseado na
[documentação pública do gateway](https://www.juntosefaz.com.br/gateway/docs).

Limitação: a integração não foi testada contra o sandbox oficial.

### Fluxo

O gateway escolhido é o da Juntos se Faz, com Pix.

1. A pessoa entra na conta e cria o pedido. A API lê o preço do banco, nunca do navegador.
2. Ao gerar o Pix, a API grava o pagamento como `pending` e só depois chama o gateway. Se ele não
   responder, a tentativa não se perde e pode ser retomada.
3. O gateway devolve o código Pix, e a tela passa a consultar o status.
4. O desfecho chega pelo simulador da tela ou pelo webhook assinado. A API muda o pagamento e o pedido
   na mesma transação do banco.
5. Aprovado, o pedido fica pago. Recusado, expirado ou com falha, aceita um novo Pix. Cancelado, é
   encerrado.

Só um pagamento `pending` muda de status. Um pagamento cancelado, por exemplo, não pode ser aprovado
depois.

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

## Execução com Docker

É o caminho mais curto: só exige Docker com Docker Compose. Não precisa de Node, pnpm nem `.env`.

```bash
docker compose --profile app up -d --wait --build
```

Constrói e sobe o site, a API, o PostgreSQL e o mock do gateway, já com as tabelas e os produtos. O
comando termina quando todos respondem. Depois, abra `http://localhost:3000`. As portas 3000, 4000, 4010 e
5432 precisam estar livres.

Para testar uma falha do gateway, informe o cenário:

```bash
MOCK_SCENARIO=timeout docker compose --profile app up -d --wait
```

Para encerrar, use `docker compose --profile app down`. Os dados continuam no volume; `down -v` apaga tudo.

As próximas seções são para rodar sem containers, com recarga automática do código.

## Requisitos

- Node.js 22.13 ou superior (22, 24 ou 26)
- pnpm 11
- Docker com Docker Compose, para o PostgreSQL

## Instalação

```bash
pnpm install
cp .env.example .env
```

Os valores do `.env.example` já funcionam localmente e não são segredos reais. O arquivo explica cada
variável com mais detalhes:

| Variável                   | Para que serve                                        |
| -------------------------- | ----------------------------------------------------- |
| `API_PORT`                 | Porta da API                                          |
| `WEB_ORIGIN`               | Endereço do site, única origem aceita pelo CORS       |
| `API_URL`                  | Endereço da API para o servidor do site               |
| `TRUST_PROXY_HOPS`         | Quantos proxies confiáveis informam o IP do visitante |
| `LOG_LEVEL`                | Nível dos logs da API                                 |
| `DATABASE_URL`             | Conexão com o PostgreSQL                              |
| `GATEWAY_BASE_URL`         | Endereço do gateway                                   |
| `GATEWAY_TOKEN`            | Token do gateway. Secreto                             |
| `GATEWAY_TIMEOUT_MS`       | Tempo máximo de espera pelo gateway                   |
| `PAYMENT_SANDBOX_CONTROLS` | Liga o simulador de pagamento, na API e na tela       |
| `PAYMENT_WEBHOOK_SECRET`   | Assina os eventos do webhook. Secreto                 |
| `MOCK_PORT`                | Porta do mock do gateway                              |
| `MOCK_SCENARIO`            | Falha que o mock simula                               |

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

### Testes

Com o PostgreSQL no ar:

```bash
pnpm test
pnpm typecheck
pnpm lint
```

Para rodar os de um só app, use `pnpm --filter @loja/api test`, `@loja/web` ou `@loja/gateway-mock`.

Os testes da API usam PostgreSQL real, em um banco próprio, `loja_test`, criado e recriado
automaticamente. Para usar outro servidor, defina `TEST_DATABASE_URL` no ambiente; o nome do banco
precisa terminar em `_test`.

O teste de ponta a ponta faz uma compra no navegador, com os três serviços no ar. Um cenário aprova o
pagamento, e o outro recusa e tenta de novo:

```bash
pnpm --filter @loja/web exec playwright install chromium   # só na primeira vez
pnpm test:e2e
```

Ele sobe os serviços sozinho, com o banco próprio `loja_e2e`. Encerre o `pnpm dev` antes, porque as portas
são as mesmas. Para usar outro servidor PostgreSQL, defina `E2E_DATABASE_URL`.

### Integração contínua

A cada push na `main` e em pull requests, o GitHub Actions roda lint, typecheck, testes com PostgreSQL,
build do site e o teste de ponta a ponta. A configuração fica em `.github/workflows/ci.yml`.

### Deploy

O site, a API e o mock são três projetos na Vercel, na região de São Paulo, com PostgreSQL no Neon. Cada app
tem o seu `vercel.json`, e o `index.ts` da API e do mock existe só para a Vercel achar a entrada.

- **Variáveis:** as mesmas do `.env.example`, com token e segredo próprios. `PAYMENT_SANDBOX_CONTROLS` precisa
  estar na API e no site.
- **Banco:** a API usa a conexão com pooler. As migrations usam a conexão direta e são aplicadas à mão, com
  `db:deploy`.
- **`TRUST_PROXY_HOPS=1`:** a Vercel informa o IP do visitante e ignora o que ele escrever no header.
- **Primeiro acesso:** depois de um tempo sem uso, o banco e as funções são suspensos e demoram um pouco mais
  para responder.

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

Preços são sempre em centavos. A sessão fica em um cookie `httpOnly` e dura 7 dias. A documentação
completa, com exemplos de sucesso e erro de cada rota, fica em `http://localhost:4000/docs`.

### Exemplos

Uma compra completa pelo terminal, com a API e o mock no ar. O `curl` guarda o cookie de sessão em
`cookies.txt`.

Cadastro (201):

```bash
curl -c cookies.txt http://localhost:4000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{ "email": "ana@example.com", "password": "senha-segura" }'
```

```json
{ "id": "e582c5eb-46de-418e-b906-0a3a64a6a452", "email": "ana@example.com" }
```

Produtos (200):

```bash
curl 'http://localhost:4000/products?pageSize=1'
```

```json
{
  "items": [
    {
      "id": "1352e363-cd3b-4712-ae74-eafc1441af54",
      "slug": "checklist-de-deploy",
      "name": "Checklist de deploy",
      "description": "Uma página em PDF com o que conferir antes e depois de publicar um projeto.",
      "priceCents": 990
    }
  ],
  "page": 1,
  "pageSize": 1,
  "total": 6
}
```

Pedido (201). Os IDs mudam a cada instalação: use o de um produto da sua lista.

```bash
curl -b cookies.txt http://localhost:4000/orders \
  -H 'Content-Type: application/json' \
  -d '{ "productId": "<ID do produto>", "customerName": "Ana Souza", "customerEmail": "ana@example.com" }'
```

```json
{
  "id": "c92dc2f0-3747-4219-b89a-9882afc924bb",
  "status": "pending_payment",
  "amountCents": 990,
  "createdAt": "2026-12-30T17:55:51.823Z",
  "product": {
    "id": "1352e363-cd3b-4712-ae74-eafc1441af54",
    "slug": "checklist-de-deploy",
    "name": "Checklist de deploy"
  },
  "payment": null
}
```

Pagamento (201):

```bash
curl -b cookies.txt -X POST http://localhost:4000/orders/<ID do pedido>/payments \
  -H 'Idempotency-Key: 5373cda0-71df-4eb8-9df5-850801d666af'
```

```json
{
  "id": "28db3612-ca38-4cd0-b707-5efb443bb55e",
  "orderId": "c92dc2f0-3747-4219-b89a-9882afc924bb",
  "status": "pending",
  "amountCents": 990,
  "pixCode": "SIMULATED_PIX_NOT_PAYABLE_payments_85b8cca379c4c8b4",
  "createdAt": "2026-12-30T17:55:51.858Z"
}
```

Aprovação simulada (200). A resposta é o mesmo pagamento, com `"status": "approved"`:

```bash
curl -b cookies.txt http://localhost:4000/sandbox/payments/<ID do pagamento>/simulate \
  -H 'Content-Type: application/json' \
  -d '{ "action": "approve" }'
```

Depois disso, `GET /orders/<ID do pedido>` mostra o pedido como `paid`.

### Coleção Bruno

A pasta `docs/bruno` tem as mesmas chamadas prontas para o [Bruno](https://www.usebruno.com), na ordem de
uso: do cadastro ao pagamento, com uma recusa, nova tentativa e aprovação por webhook. IDs, chaves e a
assinatura do webhook são preenchidos sozinhos, e cada chamada confere a resposta.

- **No aplicativo:** abra a pasta `docs/bruno` como coleção, escolha o ambiente `local` e execute as
  chamadas na ordem, ou a coleção inteira.
- **No terminal,** com a loja no ar:

  ```bash
  cd docs/bruno
  npx @usebruno/cli run --env local
  ```

O ambiente `local` usa os valores do `.env.example`. Se mudar `PAYMENT_WEBHOOK_SECRET`, mude também o
`webhookSecret` do ambiente.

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

Um pedido com nome vazio e e-mail inválido, por exemplo, responde 422:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Confira os dados.",
    "details": [
      { "field": "customerName", "message": "Informe o nome" },
      { "field": "customerEmail", "message": "E-mail inválido" }
    ]
  }
}
```

Cada resposta traz um `X-Request-Id`, que também aparece no log da requisição.

## Scripts

| Comando          | O que faz                                   |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Sobe os serviços em modo de desenvolvimento |
| `pnpm test`      | Roda os testes de todos os apps             |
| `pnpm test:e2e`  | Roda o teste de ponta a ponta no navegador  |
| `pnpm typecheck` | Verifica os tipos de todos os apps          |
| `pnpm lint`      | Procura erros comuns com o ESLint           |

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
  chegam com o mesmo IP e dividem esses limites. A contagem fica na memória de cada instância da API: no
  deploy, com várias instâncias, o limite real pode ser maior.
- **Sem conciliação:** a consulta do gateway responde sempre `pending`. Se um evento do webhook se
  perder, a loja não tem como descobrir o status real.
- **Sem expiração automática:** `expired` só chega pela simulação ou pelo webhook.
- **Aprovação tardia:** se um pagamento cancelado ou expirado for aprovado depois, a loja responde 409 e
  mantém o status. Não há estorno.
- **Assinatura sem data:** um evento antigo do webhook pode ser reenviado. Ele não muda um pagamento já
  encerrado.

## Decisões técnicas

- Por que uma API em Express separada, e não as rotas de API do Next?

Colocar toda a regra de pagamento e banco de dados na camada do Next deixaria o projeto misturado e mais dificil de organizar, além de não ser uma prática recomendada de código limpo e SOLID. Essa separação ajuda futuramente, quando for necessário realizar manutenções no código ou aprimoramentos.
Único downside é que agora são dois servidores, além de dar mais trabalho para codificar, tem o trabalho extra para configurar os servidores da API e do frontend.

- Por que sessão em cookie `httpOnly` guardada no banco, e não um token JWT no navegador?

Guardar token no localStorage facilita o roubo caso exista alguma falha de XSS na página. Além disso, com JWT é difícil invalidar a sessão na hora se o usuário sair ou precisar ser desconectado. Para isso, geramos um token aleatório, enviamos esse token em um cookie `httpOnly` e salvamos o hash dele no banco. O `httpOnly` não impede um ataque XSS, mas impede que ele leia e roube o cookie. E guardar o hash protege as sessões ativas, caso o banco vaze.

- Por que o preço fica em centavos e é copiado para o pedido?

Usar números com vírgula, ou ponto flutuante, da erro de conta no computador, e se não fosse copiado para o pedido, uma alteração em um valor hoje alteraria também o valor de pedidos antigos. A solução pensada para isso foi os preços em centavos, e no momento da compra o valor atual do produto é copiado direto para o pedido. O downside dessa implementação é que o preço fica duplicado no banco (catálogo e pedido) e precisa ser dividido por 100 na hora de exibir no site e quando a API envia o valor para o gateway.

- Por que gravar o pagamento antes de chamar o gateway?

Se eu chamar o gateway primeiro e o servidor cair ou perder conexão antes de salvar no banco, a cobrança pode ter sido criada lá fora sem nenhum registro no meu sistema. A escolha pra isso é salvar o pagamento no banco como pendente antes de chamar o gateway. Quando o gateway responde com sucesso, eu salvo o código Pix (e o ID do gateway) nesse registro e ele continua pendente. O status só muda de fato depois, com a simulação ou o webhook.

- Por que um timeout não é tratado como recusa?

Quando dá timeout, a loja não sabe se o gateway chegou a criar a cobrança ou não — e também não recebe o ID do gateway (então um webhook nem conseguiria achar esse pagamento aqui). Marcar como recusado de cara descartaria a tentativa e faria o cliente criar outro pagamento do zero. Para resolver esse problema, mantemos o pagamento como pendente para que uma nova tentativa seja realizada com a mesma `Idempotency-Key`. Isso não zera o risco de gerar uma segunda cobrança no gateway caso a primeira tenha passado lá, mas evita multiplicar registros de pagamento na loja.

- Por que o gateway fica atrás de uma interface?

Se eu usar o código de um gateway específico direto nas minhas rotas, fica muito difícil trocar de gateway depois ou testar sem fazer cobrança real. Pra isso, eu criei a interface que serve como um molde, e codifiquei o gateway para implementar as funções necessárias dessa interface.

- O que você faria diferente com mais tempo?
  - Implementaria Redis para as sessões: Para não precisar bater no Postgres toda hora só para checar se o usuário está logado.
  - Deixaria os testes mais rápidos: Com uma organização dos testes para eles rodarem em paralelo sem um atrapalhar os dados do outro no Postgres.

## Uso de IA

O registro de uso está em [docs/uso-de-ia.md](docs/uso-de-ia.md).
