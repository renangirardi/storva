import { describe, expect, it } from "vitest";
import { normalizeName } from "./normalizeName";

describe("normalizeName", () => {
  it("trims and collapses internal whitespace runs", () => {
    expect(normalizeName("  Push   day \t")).toBe("Push day");
  });

  it("turns a whitespace-only name into the empty string", () => {
    expect(normalizeName(" \n ")).toBe("");
  });

  it("keeps case, accents and markup as typed", () => {
    expect(normalizeName("<b>Café</b> LEGS")).toBe("<b>Café</b> LEGS");
  });
});
