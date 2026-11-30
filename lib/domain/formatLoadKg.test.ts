import { describe, expect, it } from "vitest";
import { formatLoadKg } from "./formatLoadKg";

describe("formatLoadKg", () => {
  it.each([
    [10, "10 kg"],
    [12.5, "12.5 kg"],
    [1.25, "1.25 kg"],
    [0.75, "0.75 kg"],
    [0, "0 kg"],
    [500, "500 kg"],
  ])("formats %d as %j", (kg, text) => {
    expect(formatLoadKg(kg)).toBe(text);
  });

  it("never prints negative zero", () => {
    expect(formatLoadKg(-0)).toBe("0 kg");
  });

  it("rounds a value with more than two decimals to two", () => {
    expect(formatLoadKg(2.006)).toBe("2.01 kg");
  });
});
