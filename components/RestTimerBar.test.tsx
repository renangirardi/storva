import { act, fireEvent, render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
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

describe("RestTimerBar lifecycle", () => {
  it("calls onEnd once when a tick and a visibilitychange both see zero", () => {
    const onEnd = vi.fn();
    render(<RestTimerBar exercises={exercises} onEnd={onEnd} />);
    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));

    act(() => {
      vi.setSystemTime(1_010_000);
      document.dispatchEvent(new Event("visibilitychange"));
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(1000);
    });

    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toBe("Rest over");
  });

  it("clears its interval and listener on unmount, so a later event does nothing", () => {
    const onEnd = vi.fn();
    const { unmount } = render(
      <RestTimerBar exercises={exercises} onEnd={onEnd} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    vi.setSystemTime(2_000_000);
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(10_000);

    expect(vi.getTimerCount()).toBe(0);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("reads the injected clock, not Date", () => {
    let clock = 50;
    render(<RestTimerBar exercises={exercises} now={() => clock} />);
    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));

    clock = 50 + 2000;
    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByRole("timer").textContent).toBe("0:03");
  });

  it("starts nothing and calls nothing when Start is unavailable", () => {
    const onStart = vi.fn();
    render(
      <RestTimerBar
        exercises={[{ ...exercises[0], restSec: 0 }]}
        onStart={onStart}
      />,
    );
    const button = screen.getByRole("button", { name: "Start rest" });

    fireEvent.click(button);

    expect(onStart).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(screen.getByRole("timer").textContent).toBe("0:00");
    expect(screen.getByText("No rest for Bench press")).toBeTruthy();
  });

  it("follows a changed stored rest while idle and keeps the run's rest while running", () => {
    const view = render(<RestTimerBar exercises={exercises} />);
    expect(screen.getByRole("timer").textContent).toBe("0:05");

    view.rerender(
      <RestTimerBar exercises={[{ ...exercises[0], restSec: 75 }]} />,
    );
    expect(screen.getByRole("timer").textContent).toBe("1:15");

    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));
    view.rerender(
      <RestTimerBar exercises={[{ ...exercises[0], restSec: 20 }]} />,
    );
    expect(screen.getByRole("timer").textContent).toBe("1:15");
  });

  it("caps a very long exercise name at two lines and keeps the time and button", () => {
    const name = "A very long exercise name ".repeat(12).trim();
    render(
      <RestTimerBar exercises={[{ ...exercises[0], exerciseName: name }]} />,
    );

    const label = screen.getByText(`Rest for ${name}`);
    expect(label.style.getPropertyValue("-webkit-line-clamp")).toBe("2");
    expect(label.style.overflowWrap).toBe("anywhere");
    expect(screen.getByRole("timer").textContent).toBe("0:05");
    expect(screen.getByRole("button", { name: "Start rest" })).toBeTruthy();
  });

  it("colours the digits muted idle, plain running and accent over", () => {
    render(<RestTimerBar exercises={exercises} />);
    const digits = screen.getByRole("timer");
    expect(digits.style.color).toBe(toRgb(colors.textMuted));

    fireEvent.click(screen.getByRole("button", { name: "Start rest" }));
    expect(digits.style.color).toBe(toRgb(colors.text));

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(digits.style.color).toBe(toRgb(colors.accentWorkouts));
  });

  it("has no axe violations with a rest of 0", async () => {
    const { container } = render(
      <RestTimerBar exercises={[{ ...exercises[0], restSec: 0 }]} />,
    );
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });
});
