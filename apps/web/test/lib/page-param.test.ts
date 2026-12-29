import { expect, it } from "vitest";
import { parsePage } from "@/lib/page-param";

it.each([
  ["3", 3],
  [undefined, 1],
  ["", 1],
  ["0", 1],
  ["1.5", 1],
  ["abc", 1],
  ["10001", 1],
  [["2", "3"], 1],
])("lê %j como página %i", (value, expected) => {
  expect(parsePage(value)).toBe(expected);
});
