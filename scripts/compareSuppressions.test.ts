// @vitest-environment node
import {
  unsuppressedErrors,
  unusedSuppressions,
} from "./compareSuppressions.mts";

const message = (ruleId: string | null, severity = 2) => ({
  ruleId,
  severity,
  message: "text",
});

describe("unsuppressedErrors", () => {
  it("returns nothing when the errors equal the suppressed count", () => {
    expect(unsuppressedErrors([message("a")], { a: { count: 1 } })).toEqual([]);
  });

  it("returns every error of a rule that exceeds its count", () => {
    const messages = [message("a"), message("a")];
    expect(unsuppressedErrors(messages, { a: { count: 1 } })).toEqual(messages);
  });

  it("returns the errors of a rule without an entry", () => {
    const messages = [message("a"), message("b")];
    expect(unsuppressedErrors(messages, { a: { count: 1 } })).toEqual([
      messages[1],
    ]);
  });

  it("never returns a warning", () => {
    expect(unsuppressedErrors([message("a", 1)], {})).toEqual([]);
  });

  it("returns a parse error, which has no rule", () => {
    const messages = [message(null)];
    expect(unsuppressedErrors(messages, { a: { count: 9 } })).toEqual(messages);
  });
});

describe("unusedSuppressions", () => {
  it("names a rule suppressed more often than it occurs", () => {
    const entry = { a: { count: 2 }, b: { count: 1 } };
    const messages = [message("a"), message("b")];
    expect(unusedSuppressions(messages, entry)).toEqual(["a"]);
  });

  it("does not count warnings as occurrences", () => {
    expect(unusedSuppressions([message("a", 1)], { a: { count: 1 } })).toEqual([
      "a",
    ]);
  });

  it("returns nothing for an empty entry", () => {
    expect(unusedSuppressions([message("a")], {})).toEqual([]);
  });
});
