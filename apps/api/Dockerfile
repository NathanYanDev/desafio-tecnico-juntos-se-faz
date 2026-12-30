# Construída a partir da raiz do projeto: o pnpm precisa do lockfile, que é um só.
FROM node:24-slim
# O Prisma usa o OpenSSL para aplicar as migrations.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
# Os testes da API usam o mock, então ele consta como dependência no lockfile.
COPY apps/gateway-mock/package.json apps/gateway-mock/
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
# O pacote da raiz entra por causa do tsx, que executa o TypeScript. A instalação já gera o cliente
# Prisma, a partir do schema copiado acima.
# Os caches do pnpm são apagados no mesmo passo: em outro, continuariam ocupando a imagem.
RUN pnpm install --frozen-lockfile --filter loja-produtos-digitais --filter @loja/api \
  && rm -rf /root/.cache /root/.local
# O código vem depois da instalação, para mudá-lo não exigir instalar tudo de novo.
COPY apps/api apps/api

USER node
WORKDIR /app/apps/api
# As migrations e o seed podem rodar a cada início: os dois só fazem o que falta.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node --import tsx src/db/seed/run.ts && exec node --import tsx src/server.ts"]
