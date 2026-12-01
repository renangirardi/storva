import { describe, expect, it } from "vitest";
import { nameKey } from "./nameKey";

describe("nameKey", () => {
  it("folds case and whitespace", () => {
    expect(nameKey("  PUSH   Day ")).toBe("push day");
  });

  it("keeps accents", () => {
    expect(nameKey("Café")).not.toBe(nameKey("Cafe"));
  });
});
