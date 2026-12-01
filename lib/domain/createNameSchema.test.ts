import { describe, expect, it } from "vitest";
import { createNameSchema } from "./createNameSchema";

const schema = createNameSchema({
  maxLength: 5,
  requiredMessage: "required",
  tooLongMessage: "too long",
});

function messageFor(value: string): string | undefined {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe("createNameSchema", () => {
  it("outputs the normalised name", () => {
    expect(schema.parse("  ab   c ")).toBe("ab c");
  });

  it("refuses an empty or whitespace-only name with the required message", () => {
    expect(messageFor("   ")).toBe("required");
  });

  it("accepts exactly the maximum length", () => {
    expect(schema.parse("abcde")).toBe("abcde");
  });

  it("refuses one character over the maximum", () => {
    expect(messageFor("abcdef")).toBe("too long");
  });

  it("counts an emoji as one character", () => {
    expect(schema.parse("ab😀de")).toBe("ab😀de");
  });
});
