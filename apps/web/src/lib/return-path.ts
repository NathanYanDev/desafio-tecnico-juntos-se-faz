const anyOrigin = "http://site";

/**
 * Lê o endereço para onde voltar depois do login. Só aceita caminhos do próprio site: sem isso, um
 * link falso poderia levar a pessoa a outro site logo após ela digitar a senha.
 */
export function parseReturnPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || !URL.canParse(value, anyOrigin)) {
    return "/";
  }
  // O navegador trata "//outro.site" e "/\outro.site" como outro domínio. A URL segue a mesma regra.
  const url = new URL(value, anyOrigin);
  const path = url.pathname + url.search;
  // O resultado também é conferido: "/.//outro.site" só vira "//outro.site" depois de normalizado.
  return url.origin === anyOrigin && !path.startsWith("//") ? path : "/";
}

/** Endereço do login ou do cadastro que depois devolve a pessoa a `returnPath`. */
export function getAccountHref(page: "/entrar" | "/cadastro", returnPath: string): string {
  return returnPath === "/" ? page : `${page}?voltar=${encodeURIComponent(returnPath)}`;
}
