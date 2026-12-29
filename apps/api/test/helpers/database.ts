/**
 * Banco usado pelos testes, separado do de desenvolvimento porque é recriado a cada execução.
 * `TEST_DATABASE_URL` permite apontar para outro servidor, como no CI.
 */
export const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgresql://loja:loja@localhost:5432/loja_test";
