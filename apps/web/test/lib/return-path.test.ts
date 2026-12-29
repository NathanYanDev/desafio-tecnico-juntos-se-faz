import { describe, expect, it } from "vitest";
import { getAccountHref, parseReturnPath } from "@/lib/return-path";

describe("parseReturnPath", () => {
  it.each(["/checkout/1", "/pedidos?status=paid&pagina=2"])("aceita %s", (path) => {
    expect(parseReturnPath(path)).toBe(path);
  });

  it.each([
    undefined,
    "",
    "pedidos",
    "https://outro.site",
    "//outro.site/x",
    "/\\outro.site",
    "/\t/outro.site",
    "javascript:alert(1)",
    // Só viram "//outro.site" depois que a URL resolve os pontos ou retira o domínio.
    "/.//outro.site",
    "/x/..//outro.site",
    "//site//outro.site",
  ])("troca %j pela página inicial", (value) => {
    expect(parseReturnPath(value)).toBe("/");
  });
});

describe("getAccountHref", () => {
  it("guarda o caminho de volta, com a query", () => {
    const href = getAccountHref("/entrar", "/pedidos?status=paid&pagina=2");

    expect(parseReturnPath(new URLSearchParams(href.split("?")[1]).get("voltar")!)).toBe(
      "/pedidos?status=paid&pagina=2",
    );
    expect(getAccountHref("/cadastro", "/")).toBe("/cadastro");
  });
});
