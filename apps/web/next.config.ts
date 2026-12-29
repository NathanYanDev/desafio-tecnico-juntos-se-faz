import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// O Next só lê o .env da própria pasta, e o projeto usa um único, na raiz.
const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // O navegador fala só com o domínio do site, para o cookie de sessão ser da mesma origem.
  rewrites() {
    const apiUrl = process.env.API_URL;
    if (!apiUrl) throw new Error("Configuração inválida. Defina API_URL no .env.");
    return Promise.resolve([{ source: "/api/:path*", destination: `${apiUrl}/:path*` }]);
  },
};

export default nextConfig;
