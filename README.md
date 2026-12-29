# Desafio Técnico - Juntos se Faz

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

Nenhum pagamento é real. O projeto utiliza um mock baseado na [documentação pública do gateway](https://www.juntosefaz.com.br/gateway/docs).

Limitação: a integração não foi testada contra o sandbox oficial.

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
