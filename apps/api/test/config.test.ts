import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const databaseUrl = "postgresql://loja:loja@localhost:5432/loja";
const gatewayUrl = "http://localhost:4010/gateway/api/v1";
const webhookSecret = "segredo-de-teste-com-32-caracteres";
const env = {
  DATABASE_URL: databaseUrl,
  WEB_ORIGIN: "http://localhost:3000",
  GATEWAY_BASE_URL: gatewayUrl,
  GATEWAY_TOKEN: "token",
  PAYMENT_WEBHOOK_SECRET: webhookSecret,
};

describe("loadConfig", () => {
  it("usa valores padrão para o que é opcional, inclusive se vier vazio", () => {
    const expected = {
      port: 4000,
      databaseUrl,
      webOrigin: "http://localhost:3000",
      logLevel: "info",
      trustProxyHops: 0,
      gateway: { baseUrl: gatewayUrl, token: "token", timeoutMs: 5000 },
      paymentWebhookSecret: webhookSecret,
      paymentSandboxControls: false,
    };

    expect(loadConfig(env)).toEqual(expected);
    expect(
      loadConfig({
        ...env,
        API_PORT: "",
        LOG_LEVEL: "",
        GATEWAY_TIMEOUT_MS: "",
        PAYMENT_SANDBOX_CONTROLS: "",
      }),
    ).toEqual(expected);
  });

  it("lê os valores do ambiente", () => {
    expect(
      loadConfig({
        DATABASE_URL: databaseUrl,
        API_PORT: "5000",
        WEB_ORIGIN: "https://loja.example",
        LOG_LEVEL: "warn",
        TRUST_PROXY_HOPS: "1",
        GATEWAY_BASE_URL: "https://gateway.example/api/v1",
        GATEWAY_TOKEN: "outro-token",
        GATEWAY_TIMEOUT_MS: "800",
        PAYMENT_WEBHOOK_SECRET: "a".repeat(32),
        PAYMENT_SANDBOX_CONTROLS: "true",
      }),
    ).toEqual({
      port: 5000,
      databaseUrl,
      webOrigin: "https://loja.example",
      logLevel: "warn",
      trustProxyHops: 1,
      gateway: { baseUrl: "https://gateway.example/api/v1", token: "outro-token", timeoutMs: 800 },
      paymentWebhookSecret: "a".repeat(32),
      paymentSandboxControls: true,
    });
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

  it.each([
    ["TRUST_PROXY_HOPS", "-1"],
    ["TRUST_PROXY_HOPS", "true"],
    ["GATEWAY_BASE_URL", undefined],
    ["GATEWAY_BASE_URL", "localhost:4010"],
    ["GATEWAY_TOKEN", ""],
    ["GATEWAY_TIMEOUT_MS", "0"],
    ["PAYMENT_WEBHOOK_SECRET", undefined],
    ["PAYMENT_WEBHOOK_SECRET", "a".repeat(31)],
    ["PAYMENT_SANDBOX_CONTROLS", "1"],
  ])("recusa %s com valor %s", (name, value) => {
    expect(() => loadConfig({ ...env, [name]: value })).toThrow(new RegExp(name));
  });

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
