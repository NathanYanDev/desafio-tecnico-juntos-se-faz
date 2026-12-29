import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // Os arquivos compartilham o mesmo banco, e alguns esvaziam as tabelas.
    fileParallelism: false,
    globalSetup: ["test/global-setup.ts"],
  },
});
