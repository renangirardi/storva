import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REST_IDLE, type RestTimerState } from "@/lib/domain/restTimer";
import { resetWakeLockWarning } from "@/lib/platform/screenWakeLock";
import { installFakeWakeLock, type FakeWakeLock } from "@/testing/fakeWakeLock";
import { useWakeLock } from "./useWakeLock";

// rest-timer-wake-lock, Scope items 3 to 6, through the hook alone.

const running = (endsAt: number): RestTimerState => ({
  phase: "running",
  endsAt,
  restSec: 90,
  exerciseId: "bench",
  exerciseName: "Bench press",
});

let wake: FakeWakeLock;
let restore: () => void;
beforeEach(() => {
  ({ fake: wake, restore } = installFakeWakeLock());
  resetWakeLockWarning();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  restore();
  vi.restoreAllMocks();
});

const flush = () => act(async () => {});
const setup = (state: RestTimerState) =>
  renderHook(
    (props: { state: RestTimerState }) => useWakeLock(props.state, () => 1000),
    {
      initialProps: { state },
    },
  );

describe("useWakeLock", () => {
  it("requests nothing while idle or over its end time", () => {
    setup(REST_IDLE);
    setup(running(1000));
    expect(wake.requests).toHaveLength(0);
  });

  it("requests when a run starts and releases when it stops", async () => {
    const { rerender, result } = setup(REST_IDLE);
    rerender({ state: running(5000) });
    wake.grant();
    await flush();
    expect(result.current).toBe("");
    rerender({ state: REST_IDLE });
    expect(wake.sentinels[0].releaseCalls).toBe(1);
  });

  it("returns the refused notice after a rejection", async () => {
    const { result } = setup(running(5000));
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    expect(result.current).toBe("Can't keep the screen on right now");
  });

  it("releases a lock granted after unmount, without a state update", async () => {
    const errors = vi.spyOn(console, "error");
    const { unmount } = setup(running(5000));
    unmount();
    wake.grant();
    await flush();
    expect(wake.sentinels[0].releaseCalls).toBe(1);
    expect(errors).not.toHaveBeenCalled();
  });
});
