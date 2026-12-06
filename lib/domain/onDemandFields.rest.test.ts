import { describe, expect, it } from "vitest";
import { mustShowFields, pencilAction, restFields } from "./onDemandFields";

// session-edit-rest-on-demand criteria 3 and 4: an exercise's rest is one
// on-demand field, and slice 1's rules apply to it unchanged.

const REST = restFields("ex-1");
const KEY = "rest-ex-1";
const ERROR = { message: "Rest must be a whole number of seconds." };

describe("restFields (criterion 4)", () => {
  it("is the exercise's one rest textbox, keyed like the editor's drafts", () => {
    expect(REST).toEqual([{ key: KEY, kind: "text" }]);
  });

  it("keys each exercise's rest apart", () => {
    expect(restFields("ex-2")[0].key).not.toBe(KEY);
  });
});

describe("the rest's forced-open rule (criterion 3)", () => {
  it("is not forced open with no draft or error", () => {
    expect(mustShowFields(REST, {}, {})).toBe(false);
  });

  it("is forced open by a draft on its key", () => {
    expect(mustShowFields(REST, { [KEY]: { text: "1:30" } }, {})).toBe(true);
  });

  it("is forced open by an error on its key", () => {
    expect(mustShowFields(REST, {}, { [KEY]: ERROR })).toBe(true);
  });

  it("ignores another exercise's rest and a set's draft", () => {
    const drafts = { "rest-ex-2": { text: "5" }, "load-s1": { text: "5" } };
    expect(mustShowFields(REST, drafts, {})).toBe(false);
  });
});

describe("the rest pencil's action (criteria 2 and 3)", () => {
  it("opens and focuses the rest field", () => {
    expect(pencilAction(REST, false, {}, {})).toEqual({
      kind: "open",
      focus: { key: KEY },
    });
  });

  it("closes, saving nothing, with no draft", () => {
    expect(pencilAction(REST, true, {}, {})).toEqual({
      kind: "close",
      save: [],
    });
  });

  it("closes, saving the pending draft, with a valid draft", () => {
    expect(pencilAction(REST, true, { [KEY]: { text: "120" } }, {})).toEqual({
      kind: "close",
      save: [KEY],
    });
  });

  it("focuses the field instead of closing with an error", () => {
    const action = pencilAction(
      REST,
      true,
      { [KEY]: { text: "-1" } },
      { [KEY]: ERROR },
    );
    expect(action).toEqual({ kind: "focus-error", focus: { key: KEY } });
  });
});
