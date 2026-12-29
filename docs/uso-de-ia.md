# Uso de inteligência artificial

Ferramenta: Claude Code (modelo Claude Opus 5.6), no terminal.

Forma de trabalho: o Nathan define o escopo, as regras de negócio e os limites de cada fase; a IA
propõe um plano, que só é executado depois de revisado e aprovado, e entrega blocos do tamanho de um commit. A
IA não executa `git add`, `git commit` nem `git push`.

## Fase 0: monorepo, mock do gateway e cliente HTTP

### Gerado pela IA

- Estrutura do monorepo: scripts, TypeScript, Vitest, `.gitignore` e `.env.example`.
- Mock do gateway (`apps/gateway-mock`) e todos os seus testes. Os testes de contrato estavam
  previstos para o Nathan, que pediu à IA para escrevê-los.
- Interface, erros, mapa de ações e cliente HTTP do gateway (`apps/api/src/gateway`), com testes. O
  mapa também estava previsto para o Nathan e foi delegado à IA.
- Primeira versão do README.

### Escrito ou decidido pelo Nathan

- Especificação da fase: rotas do mock, cenários de falha, operações do cliente, tipos de erro e
  lista de testes.
- Regras de pagamento, arquitetura e stack do projeto.
- Decisões: usar só o mock, sem pagar o sandbox oficial; Pix como único método; login obrigatório
  para comprar; pnpm.
- Revisão do texto do README.

### Como foi validado

- Contrato comparado com a documentação pública do gateway antes de escrever o mock.
- `pnpm typecheck` sem erros e `pnpm test` com 59 testes passando: 36 do mock e 23 do cliente.
- Os testes do cliente usam HTTP real contra o mock. Respostas incoerentes e quedas de conexão usam
  um servidor HTTP próprio do teste, porque o mock não produz esses casos.
- Erros introduzidos de propósito (mapa trocado, centavos sem conversão e 429 tratado como recusa)
  fizeram os testes falhar, como esperado. Depois foram desfeitos.
- Mock executado com `pnpm dev` e verificado com `curl`.

Não foi validado contra o sandbox oficial.

## Fase 1: modelagem e persistência

### Gerado pela IA

- `compose.yaml` com o PostgreSQL, schema Prisma, migration inicial e criação do cliente Prisma.
- SQL que o Prisma não gera: valores maiores que zero, e-mail em minúsculas e no máximo um pagamento
  pendente por pedido.
- Script do seed e a lista dos 6 produtos. A lista estava prevista para o Nathan e foi delegada à IA.
- Testes das regras do banco e do seed, com a preparação do banco de testes.
- Instruções de banco de dados no README.

### Escrito ou decidido pelo Nathan

- Especificação da fase: tabelas, campos, status, regras a garantir no banco e a cópia do preço para
  o pedido.
- Aprovação das propostas da IA: criar usuários e sessões já nesta fase, usar o Prisma 7 em vez do 8
  (lançado uma semana antes) e testar em um banco separado.
- Revisão do SQL da migration, aprovado sem alterações.

### Como foi validado

- `pnpm typecheck` sem erros e `pnpm test` com 84 testes passando: 36 do mock e 48 da API.
- Os testes de banco usam PostgreSQL real, com as mesmas migrations do deploy, e incluem a criação
  simultânea de pagamentos para o mesmo pedido.
- Em cópias temporárias do projeto, o índice de pagamento pendente, as validações (CHECK) e a proteção
  contra exclusão foram removidos, um grupo por vez. Em cada caso, só falharam os testes da regra
  removida.
- O Prisma não encontrou diferença entre o schema e o banco criado pela migration.
- Seed executado duas vezes no banco local: continuaram 6 produtos.

## Fase 2: API de autenticação, produtos e pedidos

### Gerado pela IA

- Base da API (`apps/api/src/app.ts`, `config.ts` e `http/`): validação com Zod, erros padronizados,
  Helmet, CORS, limites e logs.
- Rotas de produtos, autenticação e pedidos, com testes. `GET /products/:id` e o teste dele estavam
  previstos para o Nathan e foram delegados à IA.
- Documento OpenAPI, exibido em `/docs`, e as seções de rotas e erros do README.

### Escrito ou decidido pelo Nathan

- Especificação da fase: rotas, separação entre rota, serviço e acesso a dados, formato dos erros,
  proteções, dados que não podem ir para o log e o teste de preço adulterado.
- Pedido para manter o código simples. As fábricas encadeadas da primeira versão dos produtos viraram
  funções comuns.
- Aprovação das propostas da IA: incluir login, histórico e OpenAPI nesta fase, as dependências e a
  divisão em blocos.
- Ajustes de formatação em `config.ts` e o commit de cada bloco.

### Como foi validado

- `pnpm typecheck` sem erros e 180 testes passando: 36 do mock e 144 da API, com PostgreSQL real. Na
  última execução, os testes da API rodaram divididos em três partes, cada uma com seu banco.
- O teste de preço adulterado envia preço, status e dono falsos e confere os valores gravados.
- Erros introduzidos de propósito em cópias temporárias (como pedido alheio visível, sessão expirada
  aceita, token gravado sem hash e e-mail no log) fizeram os testes falhar, como esperado.
- Um teste mostrou que respostas 500 eram registradas como `info`. Foi corrigido para `error`.
- API executada e verificada com `curl`, exceto o histórico de pedidos, coberto só pelos testes.
  Página `/docs` aberta no Chrome.
- O documento OpenAPI é escrito à mão. Os testes conferem se as rotas existem, mas não comparam os
  campos das respostas com ele.

## Fase 3: pagamentos

### Gerado pela IA

- Criação do pagamento com chave de idempotência, consulta, transição de status, simulação e webhook
  assinado (`apps/api/src/payments`), com testes.
- Função `canTransition` e os testes dela. Estavam previstos para o Nathan e foram delegados à IA.
- Script que envia eventos do webhook (`webhook:send`) e as novas variáveis de ambiente.
- Atualização do OpenAPI e do README, incluindo a lista de limitações.

### Escrito ou decidido pelo Nathan

- Especificação da fase: rotas, etapas da criação, regras de transição, efeito no pedido, uso do
  gateway na simulação e lista de testes.
- Aprovação das propostas da IA: manter o pagamento pendente em erros 5xx, 429 e de rede, em vez de
  marcá-lo como `failed`; conferir a chave de idempotência antes do status do pedido; travar o pedido
  durante a criação e a transição; e incluir o webhook nesta fase.
- O commit de cada bloco.

### Como foi validado

- `pnpm typecheck` sem erros e 281 testes passando: 36 do mock e 245 da API, com PostgreSQL real. Os
  testes da API rodaram divididos em cinco partes, cada uma com seu banco.
- Quase todos os testes de pagamento chamam o mock por HTTP, inclusive nas falhas: timeout, 500, 429 e
  token recusado. Situações que ele não produz usam um servidor ou gateway próprio do teste.
- Há testes com requisições simultâneas: mesma chave, chaves diferentes, a mesma chave em dois pedidos,
  aprovar e cancelar, e evento repetido.
- Onze erros introduzidos de propósito em cópias temporárias (como retirar a trava do pedido, aceitar
  webhook sem assinatura e mudar o pagamento fora da transação) fizeram os testes falhar, como esperado.
- API e mock executados e verificados com `curl` e com `webhook:send`: criação, chave repetida, recusa
  com nova tentativa, aprovação e eventos do webhook.

Não foi validado contra o sandbox oficial.
