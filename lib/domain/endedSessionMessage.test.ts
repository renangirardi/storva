import { describe, expect, it } from "vitest";
import { endedSessionMessage } from "./endedSessionMessage";
import type { SessionExpiryNotice } from "./sessionExpiryNotice";
import { SESSION_MESSAGES } from "./workoutSession";

const SHOWN = {
  startedAt: "2026-11-30T12:00:00.000Z",
  workoutName: "Push day",
};
const ABOUT_SHOWN: SessionExpiryNotice = { outcome: "finished", ...SHOWN };
const ABOUT_ANOTHER: SessionExpiryNotice = {
  outcome: "discarded",
  startedAt: "2026-11-01T12:00:00.000Z",
  workoutName: "Legs",
};
const ENDED = SESSION_MESSAGES.alreadyEnded;
const SHOWN_TEXT = /^Your "Push day" workout from 30 Nov 2026 was finished/;
const ANOTHER_TEXT = /^Your "Legs" workout from 1 Nov 2026 was discarded/;

describe("endedSessionMessage (criterion 24n)", () => {
  it.each([true, false])(
    "puts a notice about the session shown first (refused: %s)",
    (refused) => {
      expect(
        endedSessionMessage({ notice: ABOUT_SHOWN, shown: SHOWN, refused }),
      ).toMatch(SHOWN_TEXT);
    },
  );

  it("puts a refusal above a notice about another session", () => {
    expect(
      endedSessionMessage({
        notice: ABOUT_ANOTHER,
        shown: SHOWN,
        refused: true,
      }),
    ).toBe(ENDED);
  });

  it("says a refusal with no notice", () => {
    expect(
      endedSessionMessage({ notice: undefined, shown: SHOWN, refused: true }),
    ).toBe(ENDED);
  });

  it.each([
    ["another session was shown", SHOWN],
    ["none was shown", undefined],
  ])("shows any other notice when %s (criterion 24m)", (_label, shown) => {
    expect(
      endedSessionMessage({ notice: ABOUT_ANOTHER, shown, refused: false }),
    ).toMatch(ANOTHER_TEXT);
  });

  it.each([
    ["start time", { ...SHOWN, startedAt: ABOUT_ANOTHER.startedAt }],
    ["workout name", { ...SHOWN, workoutName: "Pull day" }],
  ])("does not match a notice with another %s", (_label, shown) => {
    expect(
      endedSessionMessage({ notice: ABOUT_SHOWN, shown, refused: true }),
    ).toBe(ENDED);
  });

  it.each([SHOWN, undefined])("is undefined with nothing to say", (shown) => {
    expect(
      endedSessionMessage({ notice: undefined, shown, refused: false }),
    ).toBeUndefined();
  });
});
