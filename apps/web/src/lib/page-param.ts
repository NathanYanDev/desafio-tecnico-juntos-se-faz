/** Lê o número da página da URL. Um valor ausente ou inválido vale como a primeira. */
export function parsePage(value: string | string[] | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}
