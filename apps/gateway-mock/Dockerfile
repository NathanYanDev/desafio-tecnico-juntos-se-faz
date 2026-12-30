# Construída a partir da raiz do projeto: o pnpm precisa do lockfile, que é um só.
FROM node:24-slim
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/gateway-mock/package.json apps/gateway-mock/
# O pacote da raiz entra por causa do tsx, que executa o TypeScript.
# Os caches do pnpm são apagados no mesmo passo: em outro, continuariam ocupando a imagem.
RUN pnpm install --frozen-lockfile --filter loja-produtos-digitais --filter @loja/gateway-mock \
  && rm -rf /root/.cache /root/.local
# O código vem depois da instalação, para mudá-lo não exigir instalar tudo de novo.
COPY apps/gateway-mock apps/gateway-mock

USER node
WORKDIR /app/apps/gateway-mock
CMD ["node", "--import", "tsx", "src/server.ts"]
