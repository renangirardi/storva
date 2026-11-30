import { describe, expect, it } from "vitest";
import {
  shouldShowUpdateBanner,
  type SessionActivity,
} from "./shouldShowUpdateBanner";

describe("shouldShowUpdateBanner", () => {
  it("shows the banner when an update is waiting and no session is running", () => {
    expect(
      shouldShowUpdateBanner({
        updateWaiting: true,
        dismissed: false,
        sessionActivity: "idle",
      }),
    ).toBe(true);
  });

  it("hides the banner when no update is waiting", () => {
    expect(
      shouldShowUpdateBanner({
        updateWaiting: false,
        dismissed: false,
        sessionActivity: "idle",
      }),
    ).toBe(false);
  });

  it("hides the banner while a workout session is in progress", () => {
    expect(
      shouldShowUpdateBanner({
        updateWaiting: true,
        dismissed: false,
        sessionActivity: "in-progress",
      }),
    ).toBe(false);
  });

  it("hides the banner while session activity is still unknown", () => {
    expect(
      shouldShowUpdateBanner({
        updateWaiting: true,
        dismissed: false,
        sessionActivity: "unknown",
      }),
    ).toBe(false);
  });

  it("shows the banner when the database is blocked and the session check cannot run", () => {
    expect(
      shouldShowUpdateBanner({
        updateWaiting: true,
        dismissed: false,
        sessionActivity: "unavailable",
      }),
    ).toBe(true);
  });

  it.each<SessionActivity>(["idle", "unavailable", "in-progress", "unknown"])(
    "never shows the banner after Later was tapped (session activity %s)",
    (sessionActivity) => {
      expect(
        shouldShowUpdateBanner({
          updateWaiting: true,
          dismissed: true,
          sessionActivity,
        }),
      ).toBe(false);
    },
  );
});
