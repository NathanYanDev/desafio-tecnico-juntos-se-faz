import nextConfig from "eslint-config-next/core-web-vitals";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/.next/",
    "**/next-env.d.ts",
    "**/src/generated/",
    "**/test-results/",
    "**/playwright-report/",
  ]),
  {
    // Só no site: regras do Next.js, de React e de acessibilidade.
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [nextConfig],
    settings: { next: { rootDir: "apps/web" } },
    rules: {
      // Aponta como erro um efeito que busca dados e só muda o estado depois da resposta, que é o caso
      // de `use-order.ts`.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
    languageOptions: {
      parserOptions: {
        // O neon.ts fica na raiz, fora do tsconfig dos apps.
        projectService: { allowDefaultProject: ["neon.ts"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Uma promise esquecida esconde o erro dela. Quem não quer esperar escreve `void`.
      "@typescript-eslint/no-floating-promises": "error",
      // Handlers do React podem ser assíncronos: os do projeto tratam os próprios erros.
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: { attributes: false } },
      ],
      // O `_` marca o que precisa ser declarado, mas não é usado.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
]);
