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
import { REST_TIMER_RESERVED_SPACE } from "@/styles/restTimer";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { openField } from "@/testing/sessionFields";
import {
  addRawSessions,
  SAME_DAY,
  seedPushDaySession,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import SessionScreen from "./SessionScreen";

// rest-timer-countdown, edge cases and failure cases (Brief "Edge cases"),
// against a real database; only the clock and intervals are faked.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-rest-timer-edges-test");
const START = 1_000_000;
const NOT_SHOWN = { name: "Rest timer" };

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
const start = () => within(bar()).getByRole("button", { name: "Start rest" });
const stop = () => within(bar()).getByRole("button", { name: "Stop rest" });
const status = () => within(bar()).getByRole("status");
const barGone = () => screen.queryByRole("group", NOT_SHOWN) === null;

// Runs an action that ends the workout and waits until everything it starts
// has finished: the async database write behind it, the screen it leads to and
// the idle callback next/link uses to mark a new link visible (jsdom has no
// IntersectionObserver). Those state updates come from timers and promises, as
// in a browser, and land at random moments; any that land while act is
// expected are reported as "not wrapped in act", which made the console.error
// spy in these tests flaky. React's act flag is therefore off for this window
// only, so the spy sees real errors and not the harness's act reports.
async function endWorkoutAndSettle(action: () => Promise<void>) {
  const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const before = flags.IS_REACT_ACT_ENVIRONMENT;
  flags.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    await action();
    await waitFor(() => expect(barGone()).toBe(true));
    // Real setTimeout: only Date and intervals are faked in this file.
    await new Promise((resolve) => setTimeout(resolve, 20));
  } finally {
    flags.IS_REACT_ACT_ENVIRONMENT = before;
  }
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

async function storeRest(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  value: string,
) {
  const input = openField(`Rest (seconds) for ${name}`);
  await user.clear(input);
  await user.type(input, value);
  await user.click(document.body);
}

describe("the bar is shown only with a readable session in progress (criterion 2)", () => {
  it("is not rendered when there is no workout in progress", async () => {
    render(withAppShell(<SessionScreen />, { db: databases.open() }));

    await screen.findByText("No workout in progress.");
    expect(barGone()).toBe(true);
  });

  it("is not rendered for an unreadable session record", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    await addRawSessions(db, unreadableRecord());
    render(withAppShell(<SessionScreen />, { db }));

    await screen.findByRole("region", {
      name: "Workout in progress that can't be read",
    });
    expect(barGone()).toBe(true);
  });
});

describe("edits during a run (criterion 3)", () => {
  it("keeps the time and the label when the running exercise's rest is stored as 120", async () => {
    const { user } = await renderScreen();
    await user.click(start());
    advance(1250);

    await storeRest(user, "Bench press", "120");

    expect(timer().textContent).toBe("1:29");
    within(bar()).getByText("Rest for Bench press");
    advance(89_000);
    expect(status().textContent).toBe("Rest over");
  });

  it("shows the largest rest, 1800 seconds, as 30:00", async () => {
    const { user } = await renderScreen();
    await storeRest(user, "Bench press", "1800");

    await waitFor(() => expect(timer().textContent).toBe("30:00"));
    await user.click(start());
    advance(1_799_000);
    expect(timer().textContent).toBe("0:01");
    advance(1000);
    expect(timer().textContent).toBe("0:00");
    expect(status().textContent).toBe("Rest over");
  });

  it("uses the stored rest, not an invalid draft, when Start is pressed", async () => {
    const { user } = await renderScreen();
    const input = openField("Rest (seconds) for Bench press");
    await user.clear(input);
    await user.type(input, "5000");

    await user.click(start());

    expect(timer().textContent).toBe("1:30");
  });

  it("returns to idle when Start is pressed over an unavailable Rest over (Artificer's choice)", async () => {
    const { user } = await renderScreen();
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Bench press" }),
    );
    await storeRest(user, "Running", "1");
    await waitFor(() => expect(timer().textContent).toBe("0:01"));
    await user.click(start());
    advance(1000);
    await storeRest(user, "Running", "0");
    await waitFor(() =>
      expect(start().getAttribute("aria-disabled")).toBe("true"),
    );
    expect(status().textContent).toBe("Rest over");

    await user.click(start());

    expect(status().textContent).toBe("");
    within(bar()).getByText("No rest for Running");
  });
});

describe("clock changes and the page going to the background", () => {
  it("never shows less than 0:00 when the clock jumps forward past the end", async () => {
    const { user } = await renderScreen();
    await user.click(start());
    vi.setSystemTime(START + 500_000);
    advance(250);
    expect(timer().textContent).toBe("0:00");
    expect(status().textContent).toBe("Rest over");
  });

  it("never shows more than the rest it started with when the clock is set back during a run", async () => {
    const { user } = await renderScreen();
    await user.click(start());
    vi.setSystemTime(START - 600_000);
    advance(250);

    expect(timer().textContent).toBe("1:30");
    expect(status().textContent).toBe("");
    within(bar()).getByRole("button", { name: "Stop rest" });
  });

  it("recomputes at once on visibilitychange to visible, not while hidden", async () => {
    const { user } = await renderScreen();
    await user.click(start());
    const visibility = vi.spyOn(document, "visibilityState", "get");
    visibility.mockReturnValue("hidden");
    vi.setSystemTime(START + 30_000);
    fireEvent(document, new Event("visibilitychange"));
    expect(timer().textContent).toBe("1:30");

    visibility.mockReturnValue("visible");
    fireEvent(document, new Event("visibilitychange"));
    expect(timer().textContent).toBe("1:00");
  });
});

describe("no writes, and the run ends with the screen (criteria 4 and 5)", () => {
  it("leaves the stored session equal after Start, Stop, a new run and Rest over", async () => {
    const { db, user, session } = await renderScreen();
    const stored = async () => db.workoutSessions.get(session.id);

    await user.click(start());
    expect(await stored()).toEqual(session);
    await user.click(stop());
    expect(await stored()).toEqual(session);
    await user.click(start());
    advance(90_000);
    expect(status().textContent).toBe("Rest over");
    expect(await stored()).toEqual(session);
  });

  it("removes the bar, interval and scroll padding when a running workout is discarded", async () => {
    const { user } = await renderScreen();
    await user.click(start());
    const errors = vi.spyOn(console, "error");

    await user.click(screen.getByRole("button", { name: "Discard workout" }));
    const confirm = within(await screen.findByRole("dialog")).getByRole(
      "button",
      { name: "Discard" },
    );
    await endWorkoutAndSettle(() => user.click(confirm));

    expect(barGone()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(document.documentElement.style.scrollPaddingBottom).toBe("");
    expect(errors).not.toHaveBeenCalled();
  });

  it("removes the bar's scroll padding and logs no warning when a running workout is finished", async () => {
    const { user } = await renderScreen();
    await user.click(
      screen.getByRole("checkbox", { name: /Done, set 1 of Bench press/ }),
    );
    await user.click(start());
    const errors = vi.spyOn(console, "error");

    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    advance(1000);
    expect(timer().textContent).toBe("1:29");
    const confirm = within(await screen.findByRole("dialog")).getByRole(
      "button",
      { name: "Finish" },
    );
    await endWorkoutAndSettle(() => user.click(confirm));

    expect(barGone()).toBe(true);
    expect(document.documentElement.style.scrollPaddingBottom).toBe("");
    expect(vi.getTimerCount()).toBe(0);
    expect(errors).not.toHaveBeenCalled();
  });

  it("reserves the bar's space at the end of the content and the document, both the same", async () => {
    await renderScreen();

    const content = screen.getByRole("heading", { level: 1 }).parentElement;
    expect(content?.style.paddingBottom).toBe(REST_TIMER_RESERVED_SPACE);
    expect(document.documentElement.style.scrollPaddingBottom).toBe(
      REST_TIMER_RESERVED_SPACE,
    );
  });
});

describe("Start and Stop presses", () => {
  it("starts, stops and starts again on three quick presses, leaving one run", async () => {
    const { user } = await renderScreen();
    await user.click(start());
    await user.click(stop());
    await user.click(start());

    expect(timer().textContent).toBe("1:30");
    expect(vi.getTimerCount()).toBe(1);
    advance(90_000);
    expect(status().textContent).toBe("Rest over");
    expect(vi.getTimerCount()).toBe(0);
  });
});
