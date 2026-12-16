import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RestTimerBar from "./RestTimerBar";

// rest-timer-countdown, Scope item 9: the callbacks the next slices use.

const exercises = [
  { exerciseId: "a", exerciseName: "Bench press", restSec: 5, done: false },
];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => vi.useRealTimers());

describe("RestTimerBar callbacks", () => {
  it("calls onStart inside the press and onEnd once at zero", () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    render(
      <RestTimerBar exercises={exercises} onStart={onStart} onEnd={onEnd} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("does not call onEnd when stopped", () => {
    const onEnd = vi.fn();
    render(<RestTimerBar exercises={exercises} onEnd={onEnd} />);

    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));
    fireEvent.click(screen.getByRole("button", { name: "Stop rest" }));
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onEnd).not.toHaveBeenCalled();
  });
});
