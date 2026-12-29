import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const env = { WEB_ORIGIN: "http://localhost:3000" };

describe("loadConfig", () => {
  it("usa valores padrão para o que é opcional, inclusive se vier vazio", () => {
    const expected = { port: 4000, webOrigin: "http://localhost:3000", logLevel: "info" };

    expect(loadConfig(env)).toEqual(expected);
    expect(loadConfig({ ...env, API_PORT: "", LOG_LEVEL: "" })).toEqual(expected);
  });

  it("lê os valores do ambiente", () => {
    expect(
      loadConfig({ API_PORT: "5000", WEB_ORIGIN: "https://loja.example", LOG_LEVEL: "warn" }),
    ).toEqual({ port: 5000, webOrigin: "https://loja.example", logLevel: "warn" });
  });

  it.each(["abc", "0", "70000", "80.5"])("recusa a porta %s", (port) => {
    expect(() => loadConfig({ ...env, API_PORT: port })).toThrow(/API_PORT/);
  });

  it.each([undefined, "", "*", "localhost:3000", "http://localhost:3000/", "ftp://loja.example"])(
    "recusa a origem %s",
    (origin) => {
      expect(() => loadConfig({ WEB_ORIGIN: origin })).toThrow(/WEB_ORIGIN/);
    },
  );

  it("cita todas as variáveis inválidas sem mostrar os valores", () => {
    const load = () => loadConfig({ WEB_ORIGIN: "valor-secreto", LOG_LEVEL: "outro-segredo" });

    expect(load).toThrow(/WEB_ORIGIN[\s\S]*LOG_LEVEL/);
    expect(load).not.toThrow(/secreto|segredo/);
  });
});
