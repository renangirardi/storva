import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FakeAudioContext,
  installFakeAudioContext,
} from "@/testing/fakeAudioContext";
import {
  resetPageBeeper,
  restBeeperWithReset,
} from "@/testing/pageBeeperReset";
import RestTimerBar from "./RestTimerBar";

// rest-timer-beep, Scope items 4 and 5 and criterion 4's "onEnd receives
// the run's endsAt, exactly once": the bar's own props keep working.

vi.mock("@/lib/platform/restBeeper", (importOriginal) =>
  restBeeperWithReset(importOriginal),
);

const exercises = [
  { exerciseId: "a", exerciseName: "Bench press", restSec: 90, done: false },
];
let visibility: "visible" | "hidden";
let restore: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  restore = installFakeAudioContext();
  resetPageBeeper();
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
});
afterEach(() => {
  vi.useRealTimers();
  restore();
  delete (document as unknown as Record<string, unknown>).visibilityState;
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}
function setVisibility(next: "visible" | "hidden") {
  visibility = next;
  act(() => {
    fireEvent(document, new Event("visibilitychange"));
  });
}
const start = () =>
  fireEvent.click(screen.getByRole("button", { name: "Start rest" }));

describe("RestTimerBar with the beep", () => {
  it("calls the caller's onStart and onEnd(endsAt) once each, and beeps once", () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    render(
      <RestTimerBar exercises={exercises} onStart={onStart} onEnd={onEnd} />,
    );

    start();
    advance(90_000);
    advance(60_000);

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(1_090_000);
    expect(FakeAudioContext.instances[0].oscillators).toHaveLength(3);
  });

  it("passes the run's endsAt to onEnd even when it ends hidden, with no tone", () => {
    const onEnd = vi.fn();
    render(<RestTimerBar exercises={exercises} onEnd={onEnd} />);
    start();
    advance(80_000);
    setVisibility("hidden");
    vi.setSystemTime(1_200_000);
    setVisibility("visible");
    advance(1000);

    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(1_090_000);
    expect(FakeAudioContext.instances[0].oscillators).toHaveLength(0);
  });

  it("works without any caller callbacks", () => {
    render(<RestTimerBar exercises={exercises} />);
    start();
    expect(() => advance(90_000)).not.toThrow();
    expect(FakeAudioContext.instances[0].oscillators).toHaveLength(3);
  });
});
