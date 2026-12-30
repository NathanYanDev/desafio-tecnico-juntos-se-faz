# Construída a partir da raiz do projeto: o pnpm precisa do lockfile, que é um só.
FROM node:24-slim
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
# O pacote da raiz entra por causa do TypeScript, usado no build.
# Os caches do pnpm são apagados no mesmo passo: em outro, continuariam ocupando a imagem.
RUN pnpm install --frozen-lockfile --filter loja-produtos-digitais --filter @loja/web \
  && rm -rf /root/.cache /root/.local
# O código vem depois da instalação, para mudá-lo não exigir instalar tudo de novo.
COPY apps/web apps/web

WORKDIR /app/apps/web
# O Next grava o endereço da API no build, para o rewrite de /api. Mudá-lo exige construir de novo.
ARG API_URL
ENV API_URL=$API_URL
RUN node_modules/.bin/next build && chown -R node:node .next

USER node
CMD ["node_modules/.bin/next", "start", "--port", "3000"]
