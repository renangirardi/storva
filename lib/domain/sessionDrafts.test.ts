import { describe, expect, it } from "vitest";
import {
  durationSet,
  loadSet,
  pushDay,
  sessionOf,
  withEntry,
} from "@/testing/sessionFixtures";
import { sessionFieldKey, type SessionFieldInput } from "./parseSessionField";
import {
  draftErrors,
  draftsToSave,
  draftTexts,
  hasFailedDraft,
  withFieldLeft,
  withNewSession,
  withoutShownSaves,
  withSaveOutcome,
  withTypedDraft,
  type SessionDrafts,
} from "./sessionDrafts";

const { workout, bench, running } = pushDay();
const session = sessionOf(workout, [bench, running]);
const [benchEntry, runningEntry] = session.exercises;

/** A load field of the second Bench press set, standing in for another field. */
function otherReps(text: string): SessionFieldInput {
  return {
    kind: "load",
    exerciseId: bench.id,
    setId: benchEntry.sets[1].id,
    text,
  };
}

function load(text: string, setId = benchEntry.sets[0].id): SessionFieldInput {
  return { kind: "load", exerciseId: bench.id, setId, text };
}

function duration(minutes: string, seconds: string): SessionFieldInput {
  return {
    kind: "duration",
    exerciseId: running.id,
    setId: runningEntry.sets[0].id,
    minutes,
    seconds,
  };
}

function typed(...inputs: SessionFieldInput[]): SessionDrafts {
  return inputs.reduce(withTypedDraft, {});
}

function outcome(
  drafts: SessionDrafts,
  input: SessionFieldInput,
  result: "saved" | "failed" | "gone",
): SessionDrafts {
  return withSaveOutcome(
    drafts,
    { key: sessionFieldKey(input), input },
    result,
  );
}

/** The session with the second Bench press set holding the given load. */
function withOtherLoad(loadKg: number) {
  return withEntry(session, 0, {
    sets: benchEntry.sets.map((set, index) =>
      index === 1 ? { ...set, loadKg } : set,
    ),
  });
}

const OTHER_KEY = sessionFieldKey(otherReps(""));

describe("withTypedDraft", () => {
  it("makes a pending draft that is being edited", () => {
    const input = otherReps("120");

    expect(typed(input)).toEqual({
      [OTHER_KEY]: { input, status: "pending", editing: true },
    });
  });

  it("keeps a failed field failed while the new text is valid (criterion 5d)", () => {
    const input = otherReps("120");

    const drafts = withTypedDraft(
      outcome(typed(input), input, "failed"),
      otherReps("130"),
    );

    expect(hasFailedDraft(drafts)).toBe(true);
  });

  it("replaces a failed draft with an invalid text, whose own message applies", () => {
    const input = otherReps("120");

    const drafts = withTypedDraft(
      outcome(typed(input), input, "failed"),
      otherReps("abc"),
    );

    expect(hasFailedDraft(drafts)).toBe(false);
    expect(Object.keys(draftErrors(drafts))).toEqual([OTHER_KEY]);
  });

  it("makes a stored text pending again when retyped", () => {
    const input = otherReps("120");

    const drafts = withTypedDraft(
      outcome(typed(input), input, "saved"),
      otherReps("120"),
    );

    expect(drafts[OTHER_KEY].status).toBe("pending");
  });

  it("leaves other fields alone", () => {
    const drafts = typed(otherReps("120"));

    expect(withTypedDraft(drafts, load("12"))[OTHER_KEY]).toBe(
      drafts[OTHER_KEY],
    );
  });
});

describe("withSaveOutcome", () => {
  it.each(["saved", "failed"] as const)("marks the text %s", (result) => {
    const input = otherReps("120");

    expect(outcome(typed(input), input, result)[OTHER_KEY].status).toBe(result);
  });

  it("drops a field whose set is gone (criterion 5h)", () => {
    const input = load("12");

    expect(outcome(typed(input, otherReps("120")), input, "gone")).toEqual(
      typed(otherReps("120")),
    );
  });

  it("keeps a text retyped while the older one was being saved", () => {
    const older = otherReps("120");
    const drafts = withTypedDraft(typed(older), otherReps("130"));

    expect(outcome(drafts, older, "saved")[OTHER_KEY]).toEqual(
      drafts[OTHER_KEY],
    );
  });

  it("marks a retyped valid text failed when the older save failed", () => {
    const older = otherReps("120");
    const drafts = withTypedDraft(typed(older), otherReps("130"));

    expect(outcome(drafts, older, "failed")[OTHER_KEY]).toMatchObject({
      input: otherReps("130"),
      status: "failed",
    });
  });

  it("does not mark a retyped invalid text failed", () => {
    const older = otherReps("120");
    const drafts = withTypedDraft(typed(older), otherReps("abc"));

    expect(hasFailedDraft(outcome(drafts, older, "failed"))).toBe(false);
  });

  it.each(["saved", "failed", "gone"] as const)(
    "does not bring back a dropped draft (%s)",
    (result) => {
      expect(outcome({}, otherReps("120"), result)).toEqual({});
    },
  );
});

describe("withFieldLeft", () => {
  it("drops a stored text", () => {
    const input = otherReps("120");

    expect(
      withFieldLeft(outcome(typed(input), input, "saved"), OTHER_KEY),
    ).toEqual({});
  });

  it.each([["pending"], ["failed"]])("keeps a %s draft's text", (status) => {
    const input = otherReps("120");
    const drafts =
      status === "failed"
        ? outcome(typed(input), input, "failed")
        : typed(input);

    expect(withFieldLeft(drafts, OTHER_KEY)[OTHER_KEY]).toEqual({
      input,
      status,
      editing: false,
    });
  });

  it("ignores a field with no draft", () => {
    const drafts = typed(otherReps("120"));

    expect(withFieldLeft(drafts, "load-x")).toBe(drafts);
  });
});

describe("withNewSession", () => {
  it("drops the drafts of sets and entries it no longer has (criterion 5h)", () => {
    const drafts = typed(
      otherReps("120"),
      load("x", benchEntry.sets[2].id),
      duration("1", "0"),
    );
    const next = {
      exercises: [{ ...benchEntry, sets: benchEntry.sets.slice(0, 2) }],
    };

    expect(Object.keys(withNewSession(drafts, next))).toEqual([OTHER_KEY]);
  });

  it("keeps unsaved drafts, left or not", () => {
    const drafts = withFieldLeft(
      typed(otherReps("120"), load("abc")),
      OTHER_KEY,
    );

    expect(withNewSession(drafts, session)).toEqual(drafts);
  });

  it("keeps a stored text still being edited, and drops one that was left", () => {
    const input = otherReps("120");
    const editing = outcome(typed(input), input, "saved");
    const left = outcome(
      withFieldLeft(typed(input), OTHER_KEY),
      input,
      "saved",
    );

    expect(withNewSession(editing, session)).toEqual(editing);
    expect(withNewSession(left, session)).toEqual({});
  });
});

describe("withoutShownSaves", () => {
  const input = otherReps("120");
  const left = outcome(withFieldLeft(typed(input), OTHER_KEY), input, "saved");

  it("keeps a stored text until the session shown has its value", () => {
    expect(withoutShownSaves(left, session)).toEqual(left);
  });

  it("drops it once the session shown has its value", () => {
    expect(withoutShownSaves(left, withOtherLoad(120))).toEqual({});
  });

  it("keeps unsaved drafts and texts being edited", () => {
    const drafts = {
      ...outcome(typed(input), input, "saved"),
      ...typed(load("10")),
    };

    expect(withoutShownSaves(drafts, withOtherLoad(120))).toEqual(drafts);
  });
});

describe("draftsToSave", () => {
  it("lists valid drafts with their edits, in on-screen order", () => {
    const drafts = typed(duration("1", "30"), load("12,5"), otherReps("120"));

    expect(draftsToSave(drafts, session).map(({ edit }) => edit)).toEqual([
      {
        type: "load",
        exerciseId: bench.id,
        setId: benchEntry.sets[0].id,
        loadKg: 12.5,
      },
      {
        type: "load",
        exerciseId: bench.id,
        setId: benchEntry.sets[1].id,
        loadKg: 120,
      },
      {
        type: "duration",
        exerciseId: running.id,
        setId: runningEntry.sets[0].id,
        durationSec: 90,
      },
    ]);
  });

  it("includes failed drafts, to retry them, and leaves out stored ones", () => {
    const failed = otherReps("120");
    const saved = load("12");
    const drafts = outcome(
      outcome(typed(failed, saved), failed, "failed"),
      saved,
      "saved",
    );

    expect(draftsToSave(drafts, session).map(({ key }) => key)).toEqual([
      OTHER_KEY,
    ]);
  });

  it.each([
    ["an empty text", otherReps("")],
    ["letters", load("abc")],
    ["an out-of-range duration", duration("240", "1")],
  ])("leaves out %s", (_label, input) => {
    expect(draftsToSave(typed(input), session)).toEqual([]);
  });

  it("leaves out a set the session does not have", () => {
    expect(draftsToSave(typed(load("12", "gone")), session)).toEqual([]);
  });

  it("is empty without drafts, whatever the sets are", () => {
    const edited = withEntry(
      withEntry(session, 0, { sets: [loadSet(1, 1)] }),
      1,
      { sets: [durationSet(1)] },
    );

    expect(draftsToSave({}, edited)).toEqual([]);
  });
});

describe("draftTexts and draftErrors", () => {
  it("give every text as typed, and a message only for invalid ones", () => {
    const drafts = typed(otherReps("1:30"), load("12,5"), duration("", "x"));
    const durationKey = sessionFieldKey(duration("", ""));

    expect(draftTexts(drafts)).toEqual({
      [OTHER_KEY]: { text: "1:30" },
      [sessionFieldKey(load(""))]: { text: "12,5" },
      [durationKey]: { minutes: "", seconds: "x" },
    });
    expect(Object.keys(draftErrors(drafts)).sort()).toEqual(
      [OTHER_KEY, durationKey].sort(),
    );
    expect(draftErrors(drafts)[OTHER_KEY].message).toBe(
      "Load must be a number.",
    );
  });
});

describe("hasFailedDraft", () => {
  it("is false without drafts and with only pending ones", () => {
    expect(hasFailedDraft({})).toBe(false);
    expect(hasFailedDraft(typed(otherReps("120")))).toBe(false);
  });
});
