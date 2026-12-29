import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("usa valores padrão quando nada é informado", () => {
    expect(loadConfig({})).toEqual({ port: 4010, token: undefined, scenario: "normal" });
  });

  it("lê os valores do ambiente", () => {
    expect(
      loadConfig({ MOCK_PORT: "5000", GATEWAY_TOKEN: "abc", MOCK_SCENARIO: "timeout" }),
    ).toEqual({ port: 5000, token: "abc", scenario: "timeout" });
  });

  it("recusa cenário desconhecido", () => {
    expect(() => loadConfig({ MOCK_SCENARIO: "tiemout" })).toThrow(/MOCK_SCENARIO/);
  });

  it.each(["abc", "0", "70000"])("recusa a porta %s", (port) => {
    expect(() => loadConfig({ MOCK_PORT: port })).toThrow(/MOCK_PORT/);
  });
});
