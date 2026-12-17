import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { REST_TIMER_BAR_HEIGHT } from "@/styles/restTimer";
import { colors, sizing, typography } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { openField } from "@/testing/sessionFields";
import { SAME_DAY, seedPushDaySession } from "@/testing/sessionFixtures";
import SessionScreen from "./SessionScreen";

// rest-timer-countdown, criteria 2 to 6, against a real database. Only the
// clock and intervals are faked, so the database keeps working.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-rest-timer-test");
const START = 1_000_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(SAME_DAY);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function renderScreen() {
  const db = databases.open();
  const seeded = await seedPushDaySession(db);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const view = render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  // findByRole can resolve before React runs the mount's passive effects
  // (the scroll padding); flush them so the tests read a settled screen.
  await act(async () => {});
  vi.setSystemTime(START);
  return { db, user, ...view, ...seeded };
}

const bar = () => screen.getByRole("group", { name: "Rest timer" });
const timer = () => within(bar()).getByRole("timer");
const startButton = () =>
  within(bar()).getByRole<HTMLButtonElement>("button", { name: "Start rest" });
const stopButton = () =>
  within(bar()).getByRole<HTMLButtonElement>("button", { name: "Stop rest" });
const status = () => within(bar()).getByRole("status");
const label = (text: string) => within(bar()).getByText(text);

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

async function markBenchDone(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole("button", { name: "Mark exercise done, Bench press" }),
  );
}

describe("the bar follows the current exercise (criterion 2)", () => {
  it("shows the current exercise's stored rest, then the next one", async () => {
    const { user } = await renderScreen();

    label("Rest for Bench press");
    expect(timer().textContent).toBe("1:30");
    expect(startButton().getAttribute("aria-disabled")).toBeNull();

    await markBenchDone(user);

    await waitFor(() => label("Rest for Running"));
    expect(timer().textContent).toBe("1:00");
  });

  it("shows a stored rest only, not a draft", async () => {
    const { user } = await renderScreen();
    await markBenchDone(user);
    await waitFor(() => label("Rest for Running"));

    const input = openField("Rest (seconds) for Running");
    await user.clear(input);
    await user.type(input, "120");
    await user.click(document.body);
    await waitFor(() => expect(timer().textContent).toBe("2:00"));

    await user.clear(input);
    await user.type(input, "150");
    expect(timer().textContent).toBe("2:00");
  });

  it("is unavailable with a rest of 0 and does nothing when pressed", async () => {
    const { user } = await renderScreen();
    await markBenchDone(user);
    await waitFor(() => label("Rest for Running"));
    const input = openField("Rest (seconds) for Running");
    await user.clear(input);
    await user.type(input, "0");
    await user.click(document.body);

    await waitFor(() => label("No rest for Running"));
    expect(timer().textContent).toBe("0:00");
    expect(startButton().getAttribute("aria-disabled")).toBe("true");
    await user.click(startButton());
    expect(timer().textContent).toBe("0:00");
    expect(status().textContent).toBe("");
  });

  it("says all exercises are done, with Start unavailable", async () => {
    const { user } = await renderScreen();
    await markBenchDone(user);
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Running" }),
    );

    await waitFor(() => label("All exercises done"));
    expect(timer().textContent).toBe("0:00");
    expect(startButton().getAttribute("aria-disabled")).toBe("true");
  });
});

describe("a run counts down from its end time (criterion 3)", () => {
  it("counts down, keeps focus and ignores edits during the run", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());

    expect(stopButton()).toBe(document.activeElement);
    expect(timer().textContent).toBe("1:30");
    advance(1250);
    expect(timer().textContent).toBe("1:29");
    advance(60_000);
    expect(timer().textContent).toBe("0:29");

    await markBenchDone(user);
    expect(timer().textContent).toBe("0:29");
    label("Rest for Bench press");
  });

  it("shows Rest over at once when the page turns visible after a long gap", async () => {
    await renderScreen().then(({ user }) => user.click(startButton()));

    vi.setSystemTime(1_100_000);
    fireEvent(document, new Event("visibilitychange"));

    expect(status().textContent).toBe("Rest over");
    expect(timer().textContent).toBe("0:00");
  });

  it("never shows more than the rest or less than zero when the clock moves", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());

    vi.setSystemTime(0);
    advance(250);
    expect(timer().textContent).toBe("1:30");
  });
});

describe("Stop and Rest over (criterion 4)", () => {
  it("stops back to idle", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(10_000);
    await user.click(stopButton());

    expect(timer().textContent).toBe("1:30");
    startButton();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ends once, stays over, and starts a new run from Start", async () => {
    const { user, db, session } = await renderScreen();
    await user.click(startButton());
    advance(90_000);

    expect(timer().textContent).toBe("0:00");
    expect(status().textContent).toBe("Rest over");
    expect(getComputedStyle(timer()).color).toBe(toRgb(colors.accentWorkouts));
    advance(600_000);
    expect(status().textContent).toBe("Rest over");
    expect(vi.getTimerCount()).toBe(0);

    await user.click(startButton());
    expect(timer().textContent).toBe("1:30");
    stopButton();
    expect(status().textContent).toBe("");
    expect(await db.workoutSessions.get(session.id)).toEqual(session);
  });

  it("clears Rest over when the current exercise changes", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(90_000);
    await markBenchDone(user);

    await waitFor(() => label("Rest for Running"));
    expect(timer().textContent).toBe("1:00");
    expect(status().textContent).toBe("");
  });

  it("keeps Rest over when the last exercise is done mid-run", async () => {
    const { user } = await renderScreen();
    await markBenchDone(user);
    await waitFor(() => label("Rest for Running"));
    await user.click(startButton());
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Running" }),
    );
    await screen.findByRole("button", {
      name: "Mark exercise not done, Running",
    });
    await act(async () => {});
    advance(60_000);

    expect(status().textContent).toBe("Rest over");
    label("Rest for Running");
    expect(startButton().getAttribute("aria-disabled")).toBe("true");
  });
});

describe("the run ends with the screen (criterion 5)", () => {
  it("clears the interval and the scroll padding on unmount", async () => {
    const { unmount, user } = await renderScreen();
    await user.click(startButton());
    expect(document.documentElement.style.scrollPaddingBottom).not.toBe("");
    const errors = vi.spyOn(console, "error");

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    expect(document.documentElement.style.scrollPaddingBottom).toBe("");
    expect(errors).not.toHaveBeenCalled();
  });

  it("is not shown on the summary after Finish", async () => {
    const { user } = await renderScreen();
    await user.click(
      screen.getByRole("checkbox", { name: /Done, set 1 of Bench press/ }),
    );
    await user.click(startButton());
    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Finish",
      }),
    );

    await waitFor(() =>
      expect(screen.queryByRole("group", { name: "Rest timer" })).toBeNull(),
    );
    // The bar leaves the DOM before React runs its passive cleanups (the
    // interval's clearInterval); flush them so no tick can fire in between.
    await act(async () => {});
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is fixed to the bottom with tokens, and the content reserves its space", async () => {
    await renderScreen();
    const style = bar().style;

    expect(style.position).toBe("fixed");
    expect(style.bottom).toBe("0px");
    expect(bar().getAttribute("style")).toContain(
      "env(safe-area-inset-bottom)",
    );
    expect(document.documentElement.style.scrollPaddingBottom).toBe(
      `calc(${REST_TIMER_BAR_HEIGHT}px + env(safe-area-inset-bottom))`,
    );
    const content = screen.getByRole("heading", { level: 1 }).parentElement;
    expect(content?.getAttribute("style")).toContain(
      `${REST_TIMER_BAR_HEIGHT}px`,
    );
    const button = startButton().style;
    expect(button.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(button.minWidth).toBe(`${sizing.touchTarget}px`);
    const digits = timer().style;
    // jsdom drops the quotes around family names when it serializes.
    expect(digits.fontFamily).toBe(
      typography.monoFontFamily.replaceAll('"', ""),
    );
    expect(digits.fontVariantNumeric).toBe("tabular-nums");
    expect(digits.fontSize).toBe(`${typography.scale.timer[0]}px`);
  });
});

describe("accessibility (criterion 6)", () => {
  it("names the digits 'Rest time left' for assistive technology", async () => {
    await renderScreen();

    expect(timer().getAttribute("aria-label")).toBe("Rest time left");
  });

  it("has no axe violations idle, running, over and unavailable", async () => {
    const { user, container } = await renderScreen();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(startButton());
    expect(await axe(container)).toHaveNoViolations();

    advance(90_000);
    expect(await axe(container)).toHaveNoViolations();

    await markBenchDone(user);
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Running" }),
    );
    await waitFor(() => label("All exercises done"));
    expect(await axe(container)).toHaveNoViolations();
  });
});
