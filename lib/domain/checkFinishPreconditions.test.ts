import { describe, expect, it } from "vitest";
import { durationSet, loadSet } from "@/testing/sessionFixtures";
import {
  checkFinishPreconditions,
  countUndoneSets,
  finishConfirmationMessage,
} from "./checkFinishPreconditions";
import type { SessionSet } from "./workoutSession";

function session(...entries: SessionSet[][]) {
  return { exercises: entries.map((sets) => ({ sets })) };
}

const BASE =
  "Finish this workout? Exercise defaults will be updated from the sets marked done.";

describe("checkFinishPreconditions (criterion 11)", () => {
  it("allows finishing with a done set and no invalid field", () => {
    expect(
      checkFinishPreconditions(session([loadSet(10, 10, true)]), {
        hasInvalidField: false,
      }),
    ).toEqual({ ok: true });
  });

  it("refuses an invalid field first, even with no set done", () => {
    expect(
      checkFinishPreconditions(session([loadSet(10, 10, false)]), {
        hasInvalidField: true,
      }),
    ).toEqual({
      ok: false,
      reason: "invalid-fields",
      message: "Fix the highlighted fields before finishing.",
    });
  });

  it("refuses when no set in any exercise is done", () => {
    expect(
      checkFinishPreconditions(
        session([loadSet(10, 10, false)], [durationSet(60, false)]),
        { hasInvalidField: false },
      ),
    ).toEqual({
      ok: false,
      reason: "no-done-sets",
      message: "Mark at least one set done, or discard the workout.",
    });
  });

  it("allows finishing when only a later exercise has a done set", () => {
    expect(
      checkFinishPreconditions(
        session([loadSet(10, 10, false)], [durationSet(60, true)]),
        { hasInvalidField: false },
      ).ok,
    ).toBe(true);
  });
});

describe("finishConfirmationMessage (criterion 13)", () => {
  it("is the base text when every set is done", () => {
    expect(finishConfirmationMessage(session([loadSet(10, 10)]))).toBe(BASE);
  });

  it("uses the singular for one undone set", () => {
    expect(
      finishConfirmationMessage(
        session([loadSet(10, 10), loadSet(10, 10), loadSet(20, 12, false)]),
      ),
    ).toBe(`${BASE} 1 set is not marked done and won't count.`);
  });

  it("counts undone sets across every exercise", () => {
    expect(
      finishConfirmationMessage(
        session([loadSet(10, 10, false)], [durationSet(60, false)]),
      ),
    ).toBe(`${BASE} 2 sets are not marked done and won't count.`);
  });
});

describe("countUndoneSets", () => {
  it("is 0 for an all-done session", () => {
    expect(countUndoneSets(session([loadSet(10, 10)]))).toBe(0);
  });
});
