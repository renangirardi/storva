import { describe, expect, it } from "vitest";
import {
  mustShowFields,
  pencilAction,
  setFields,
  type OnDemandField,
} from "./onDemandFields";
import type { SessionSet } from "./workoutSession";

// session-edit-sets-on-demand: which fields a set row hides, when they must
// stay shown (criterion 4) and what its pencil does (criteria 3 and 4).

const LOAD: SessionSet = {
  id: "s1",
  kind: "load",
  loadKg: 10,
  reps: 10,
  done: false,
};
const DURATION: SessionSet = {
  id: "s2",
  kind: "duration",
  durationSec: 1800,
  done: false,
};
const LOAD_FIELDS = setFields("ex-1", LOAD);
const DURATION_FIELDS = setFields("ex-1", DURATION);
const ERROR = { message: "Reps must be a whole number." };

describe("setFields", () => {
  it("lists a load set's load then reps, as single textboxes", () => {
    expect(LOAD_FIELDS).toEqual([
      { key: "load-s1", kind: "text" },
      { key: "reps-s1", kind: "text" },
    ]);
  });

  it("lists a duration set's one minutes-and-seconds field", () => {
    expect(DURATION_FIELDS).toEqual([{ key: "duration-s2", kind: "time" }]);
  });
});

describe("mustShowFields (criterion 4)", () => {
  it("is false with no draft and no error in the row", () => {
    expect(mustShowFields(LOAD_FIELDS, {}, {})).toBe(false);
  });

  it("is true while one of the row's fields has a draft", () => {
    expect(mustShowFields(LOAD_FIELDS, { "reps-s1": { text: "12" } }, {})).toBe(
      true,
    );
  });

  it("is true while one of the row's fields has an error", () => {
    expect(mustShowFields(DURATION_FIELDS, {}, { "duration-s2": ERROR })).toBe(
      true,
    );
  });

  it("ignores drafts and errors of other rows", () => {
    expect(
      mustShowFields(
        LOAD_FIELDS,
        { "reps-other": { text: "1" } },
        { "load-other": ERROR },
      ),
    ).toBe(false);
  });

  it("is false for a row with no fields", () => {
    expect(mustShowFields([], { "load-s1": { text: "1" } }, {})).toBe(false);
  });
});

describe("pencilAction", () => {
  it("criterion 3: opening a load row focuses its Load field", () => {
    expect(pencilAction(LOAD_FIELDS, false, {}, {})).toEqual({
      kind: "open",
      focus: { key: "load-s1" },
    });
  });

  it("criterion 3: opening a duration row focuses Minutes", () => {
    expect(pencilAction(DURATION_FIELDS, false, {}, {})).toEqual({
      kind: "open",
      focus: { key: "duration-s2", part: "minutes" },
    });
  });

  it("criterion 3: closing a row with no draft or error saves nothing", () => {
    expect(pencilAction(LOAD_FIELDS, true, {}, {})).toEqual({
      kind: "close",
      save: [],
    });
  });

  it("criterion 4: closing a row with pending drafts names each to save, in order", () => {
    const drafts = { "reps-s1": { text: "8" }, "load-s1": { text: "12" } };

    expect(pencilAction(LOAD_FIELDS, true, drafts, {})).toEqual({
      kind: "close",
      save: ["load-s1", "reps-s1"],
    });
  });

  it("criterion 4: on a row with an error, focuses the first field with one", () => {
    const errors = { "reps-s1": ERROR };

    expect(pencilAction(LOAD_FIELDS, true, {}, errors)).toEqual({
      kind: "focus-error",
      focus: { key: "reps-s1" },
    });
  });

  it("criterion 4: a duration error focuses the part it names first", () => {
    const errors = {
      "duration-s2": { message: "Seconds…", parts: ["seconds" as const] },
    };

    expect(pencilAction(DURATION_FIELDS, true, {}, errors)).toEqual({
      kind: "focus-error",
      focus: { key: "duration-s2", part: "seconds" },
    });
  });

  it("criterion 4: a duration error with no parts focuses Minutes", () => {
    expect(
      pencilAction(DURATION_FIELDS, true, {}, { "duration-s2": ERROR }),
    ).toEqual({
      kind: "focus-error",
      focus: { key: "duration-s2", part: "minutes" },
    });
  });

  it("prefers focusing an error over saving the row's other drafts", () => {
    const action = pencilAction(
      LOAD_FIELDS,
      true,
      { "load-s1": { text: "12" } },
      { "reps-s1": ERROR },
    );

    expect(action.kind).toBe("focus-error");
  });

  it("closes, saving nothing, for a row with no fields (boundary)", () => {
    const none: OnDemandField[] = [];

    expect(pencilAction(none, false, {}, {})).toEqual({
      kind: "close",
      save: [],
    });
  });
});
