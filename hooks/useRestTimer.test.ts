import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RestIdleState } from "@/lib/domain/restTimer";
import { useRestTimer } from "./useRestTimer";

// rest-timer-countdown, Scope item 9: the contract the next slices rely on.

const READY: RestIdleState = {
  kind: "ready",
  exerciseId: "bench",
  exerciseName: "Bench press",
  restSec: 2,
};
const NO_REST: RestIdleState = {
  kind: "no-rest",
  exerciseId: "bench",
  exerciseName: "Bench press",
};

let clock = 0;
const now = () => clock;

function advance(ms: number) {
  clock += ms;
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  clock = 1000;
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(idle: RestIdleState = READY) {
  const onStart = vi.fn();
  const onEnd = vi.fn();
  const view = renderHook(
    (props: { idle: RestIdleState }) =>
      useRestTimer({ idle: props.idle, now, onStart, onEnd }),
    { initialProps: { idle } },
  );
  return { ...view, onStart, onEnd };
}

const running = (r: { current: { state: { phase: string } } }) =>
  r.current.state.phase === "running";

describe("onStart", () => {
  it("is called synchronously inside the Start press, before any render or tick", () => {
    const { result, onStart } = setup();
    let calledDuringPress = 0;
    act(() => {
      result.current.toggle();
      calledDuringPress = onStart.mock.calls.length;
    });

    expect(calledDuringPress).toBe(1);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("is not called when the exercise has no rest", () => {
    const { result, onStart } = setup(NO_REST);
    act(() => result.current.toggle());

    expect(onStart).not.toHaveBeenCalled();
    expect(running(result)).toBe(false);
  });

  it("is not called by the Stop press", () => {
    const { result, onStart } = setup();
    act(() => result.current.toggle());
    act(() => result.current.toggle());

    expect(onStart).toHaveBeenCalledTimes(1);
  });
});

describe("onEnd", () => {
  it("is called exactly once when the run reaches zero, and not again afterwards", () => {
    const { result, onEnd } = setup();
    act(() => result.current.toggle());
    advance(1500);
    expect(onEnd).not.toHaveBeenCalled();

    advance(500);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(result.current.state.phase).toBe("over");
    advance(5000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("is not called when the run is stopped before zero", () => {
    const { result, onEnd } = setup();
    act(() => result.current.toggle());
    advance(1000);
    act(() => result.current.toggle());
    advance(5000);

    expect(onEnd).not.toHaveBeenCalled();
    expect(result.current.state.phase).toBe("idle");
  });

  it("is called once when the clock jumps past the end and two ticks arrive before a render", () => {
    const { result, onEnd } = setup();
    act(() => result.current.toggle());
    clock += 60_000;
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe("running", () => {
  it("is false until Start, true during the run, and false after Stop", () => {
    const { result } = setup();
    expect(running(result)).toBe(false);

    act(() => result.current.toggle());
    expect(running(result)).toBe(true);
    expect(result.current.seconds).toBe(2);

    advance(1000);
    expect(result.current.seconds).toBe(1);
    act(() => result.current.toggle());
    expect(running(result)).toBe(false);
  });

  it("is false once the run ends", () => {
    const { result } = setup();
    act(() => result.current.toggle());
    advance(2000);

    expect(running(result)).toBe(false);
    expect(result.current.seconds).toBe(0);
  });

  it("is false after unmount, with no timers left", () => {
    const { result, unmount, onEnd } = setup();
    act(() => result.current.toggle());
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    advance(5000);
    expect(onEnd).not.toHaveBeenCalled();
  });
});

describe("cleanup", () => {
  it("adds the visibilitychange listener only while running and removes it on Stop", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { result } = setup();
    const added = () =>
      add.mock.calls.filter(([type]) => type === "visibilitychange");
    const removed = () =>
      remove.mock.calls.filter(([type]) => type === "visibilitychange");
    expect(added()).toHaveLength(0);

    act(() => result.current.toggle());
    expect(added()).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(1);

    act(() => result.current.toggle());
    expect(removed()).toHaveLength(1);
    expect(removed()[0]?.[1]).toBe(added()[0]?.[1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("removes the visibilitychange listener on unmount", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { result, unmount } = setup();
    act(() => result.current.toggle());
    const handler = add.mock.calls.find(
      ([type]) => type === "visibilitychange",
    )?.[1];

    unmount();

    expect(remove).toHaveBeenCalledWith("visibilitychange", handler);
  });

  it("recomputes at once when the page turns visible, without waiting for the interval", () => {
    const { result } = setup();
    act(() => result.current.toggle());
    clock += 1000;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current.seconds).toBe(1);
  });
});

describe("the current exercise changing", () => {
  it("clears Rest over when the idle exercise changes", () => {
    const { result, rerender } = setup();
    act(() => result.current.toggle());
    advance(2000);
    expect(result.current.state.phase).toBe("over");

    rerender({ idle: { ...READY, exerciseId: "squat" } });

    expect(result.current.state.phase).toBe("idle");
  });
});
