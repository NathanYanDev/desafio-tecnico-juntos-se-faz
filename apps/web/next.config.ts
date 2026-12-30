import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// O Next só lê o .env da própria pasta, e o projeto usa um único, na raiz.
const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // O lint tem comando próprio, `pnpm lint`, com uma configuração só para os três apps.
  eslint: { ignoreDuringBuilds: true },
  headers() {
    return Promise.resolve([
      {
        // Menos /api: ali o Helmet da API já envia os seus, e os valores se misturariam.
        source: "/((?!api/).*)",
        headers: [
          // Impede que outro site mostre a loja em um frame e engane quem clica.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ]);
  },
  // O navegador fala só com o domínio do site, para o cookie de sessão ser da mesma origem.
  rewrites() {
    const apiUrl = process.env.API_URL;
    if (!apiUrl) throw new Error("Configuração inválida. Defina API_URL no .env.");
    return Promise.resolve([{ source: "/api/:path*", destination: `${apiUrl}/:path*` }]);
  },
};

export default nextConfig;
