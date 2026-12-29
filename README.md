# Loja de produtos digitais

Loja simples com checkout via Pix simulado, feita para o desafio técnico de Desenvolvedor Full Stack
Júnior da Juntos se Faz.

> Projeto em desenvolvimento.

## Estrutura

| Pasta               | Conteúdo                                |
| ------------------- | --------------------------------------- |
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

| Valor         | Resposta em `/payments`       |
| ------------- | ----------------------------- |
| `normal`      | Segue a documentação          |
| `timeout`     | Não responde                  |
| `error`       | 500 `request_error`           |
| `unavailable` | 503 `sandbox_unavailable`     |
| `rate_limit`  | 429, sem corpo JSON           |

## Requisitos

- Node.js 22.13 ou superior (22, 24 ou 26)
- pnpm 11

## Instalação

```bash
pnpm install
cp .env.example .env
```

As variáveis de ambiente estão explicadas no próprio `.env.example`.

## Scripts

| Comando          | O que faz                                   |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Sobe os serviços em modo de desenvolvimento |
| `pnpm test`      | Roda os testes de todos os apps             |
| `pnpm typecheck` | Verifica os tipos de todos os apps          |
