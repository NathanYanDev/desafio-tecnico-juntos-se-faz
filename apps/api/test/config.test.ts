import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const databaseUrl = "postgresql://loja:loja@localhost:5432/loja";
const env = { DATABASE_URL: databaseUrl, WEB_ORIGIN: "http://localhost:3000" };

describe("loadConfig", () => {
  it("usa valores padrão para o que é opcional, inclusive se vier vazio", () => {
    const expected = {
      port: 4000,
      databaseUrl,
      webOrigin: "http://localhost:3000",
      logLevel: "info",
    };

    expect(loadConfig(env)).toEqual(expected);
    expect(loadConfig({ ...env, API_PORT: "", LOG_LEVEL: "" })).toEqual(expected);
  });

  it("lê os valores do ambiente", () => {
    expect(
      loadConfig({ ...env, API_PORT: "5000", WEB_ORIGIN: "https://loja.example", LOG_LEVEL: "warn" }),
    ).toEqual({ port: 5000, databaseUrl, webOrigin: "https://loja.example", logLevel: "warn" });
  });

  it.each(["abc", "0", "70000", "80.5"])("recusa a porta %s", (port) => {
    expect(() => loadConfig({ ...env, API_PORT: port })).toThrow(/API_PORT/);
  });

  it.each([undefined, "", "*", "localhost:3000", "http://localhost:3000/", "ftp://loja.example"])(
    "recusa a origem %s",
    (origin) => {
      expect(() => loadConfig({ ...env, WEB_ORIGIN: origin })).toThrow(/WEB_ORIGIN/);
    },
  );

  it.each([undefined, "", "localhost:5432", "mysql://localhost/loja"])(
    "recusa a URL do banco %s",
    (url) => {
      expect(() => loadConfig({ ...env, DATABASE_URL: url })).toThrow(/DATABASE_URL/);
    },
  );

  it("cita todas as variáveis inválidas sem mostrar os valores", () => {
    const load = () =>
      loadConfig({
        DATABASE_URL: "senha-secreta",
        WEB_ORIGIN: "valor-secreto",
        LOG_LEVEL: "outro-segredo",
      });

    expect(load).toThrow(/DATABASE_URL[\s\S]*WEB_ORIGIN[\s\S]*LOG_LEVEL/);
    expect(load).not.toThrow(/secret|segredo/);
  });
});
