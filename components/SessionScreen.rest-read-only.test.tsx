import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { colors } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import {
  loadSet,
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
  storeRestSec,
  withEntry,
} from "@/testing/sessionFixtures";
import HistoryEntryScreen from "./HistoryEntryScreen";
import SessionScreen from "./SessionScreen";

// session-rest-read-only criteria 1, 2, 3 and 6: the rest is read-only text
// on the progress line; the session record still carries it.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-session-rest-read-only-test");

beforeEach(() => {
  setDeviceClock(SAME_DAY);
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
  const user = userEvent.setup();
  const view = render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  return { db, user, ...seeded, ...view };
}

function sectionElement(name: string): HTMLElement {
  return screen.getByRole("heading", { name }).parentElement as HTMLElement;
}

function expectNoRestControl(): void {
  expect(screen.queryAllByRole("button", { name: /^Edit rest/ })).toEqual([]);
  expect(screen.queryAllByRole("textbox", { name: /^Rest/ })).toEqual([]);
  expect(screen.queryAllByLabelText(/Rest \(seconds\)/)).toEqual([]);
}

describe("progress line (criterion 1)", () => {
  it("shows 0 of 3 sets done, Rest 90s, Current in that order for Bench press", async () => {
    await renderScreen();

    const rest = within(sectionElement("Bench press")).getByText("Rest 90s");
    expect(
      Array.from(rest.parentElement!.children).map((c) => c.textContent),
    ).toEqual(["0 of 3 sets done", "Rest 90s", "Current"]);
    expect(rest.style.fontStyle).toBe("italic");
    expect(rest.style.color).toBe(toRgb(colors.textMuted));
    expect(rest.style.fontSize).toBe("");
  });

  it("shows Rest 60s the same way in the dimmed Running section", async () => {
    await renderScreen();

    const rest = within(sectionElement("Running")).getByText("Rest 60s");
    expect(rest.style.fontStyle).toBe("italic");
    expect(rest.style.color).toBe(toRgb(colors.textMuted));
    expect(within(sectionElement("Running")).queryByText("Current")).toBeNull();
  });

  it("holds no rest text between the progress line and the first set row", async () => {
    await renderScreen();

    const progress = within(sectionElement("Bench press"))
      .getByText("Rest 90s")
      .closest("p")!;
    const list = progress.nextElementSibling!;
    expect(list.tagName).toBe("OL");
    expect(within(list as HTMLElement).queryByText(/Rest \d/)).toBeNull();
  });

  it("shows Rest 0s and keeps the bar at No rest for the exercise", async () => {
    const { db } = await renderScreen();
    await storeRestSec(db, 0, 0);

    expect(await screen.findByText("Rest 0s")).toBeTruthy();
    const bar = screen.getByRole("group", { name: "Rest timer" });
    expect(within(bar).getByText("No rest for Bench press")).toBeTruthy();
    expect(
      within(bar)
        .getByRole("button", { name: "Start rest" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("shows Rest 1800s with the longest rest", async () => {
    const { db } = await renderScreen();
    await storeRestSec(db, 0, 1800);

    expect(await screen.findByText("Rest 1800s")).toBeTruthy();
  });
});

describe("no in-session rest edit (criterion 2)", () => {
  it("has no rest button or textbox at the start", async () => {
    await renderScreen();

    expectNoRestControl();
  });

  it("has none after Bench press is marked done", async () => {
    const { user } = await renderScreen();
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Bench press" }),
    );
    await screen.findByText("Done");

    expectNoRestControl();
  });

  it("has none with every exercise done", async () => {
    const { user } = await renderScreen();
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Bench press" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Running" }),
    );
    await waitFor(() =>
      expect(screen.getByText("All exercises done")).toBeTruthy(),
    );

    expectNoRestControl();
  });

  it("reaches no rest control when tabbing through the screen", async () => {
    const { user } = await renderScreen();
    const reached: string[] = [];
    for (let i = 0; i < 60; i += 1) {
      await user.tab();
      const active = document.activeElement as HTMLElement;
      reached.push(
        active.getAttribute("aria-label") ?? active.textContent ?? "",
      );
    }

    expect(
      reached.filter((name) => /Edit rest|Rest \(seconds\)/.test(name)),
    ).toEqual([]);
  });
});

describe("rest still comes from the session record (criterion 3)", () => {
  it("starts each entry at its exercise's default rest", async () => {
    const { db, session, bench, running } = await renderScreen();

    const record = await db.workoutSessions.get(session.id);
    expect(record?.exercises.map((e) => e.restSec)).toEqual([
      bench.defaultRestSec,
      running.defaultRestSec,
    ]);
  });

  it("loads a stored rest of 120, shows it and times 2:00, Finish updates the default, history shows rest 120s", async () => {
    const db = databases.open();
    const seeded = await seedPushDaySession(db);
    await db.workoutSessions.put(
      withEntry(seeded.session, 0, {
        restSec: 120,
        sets: [loadSet(10, 10), loadSet(10, 10), loadSet(10, 10)],
      }),
    );
    const user = userEvent.setup();
    const view = render(withAppShell(<SessionScreen />, { db }));
    await screen.findByRole("button", { name: "Finish workout" });

    expect(screen.getByText("Rest 120s")).toBeTruthy();
    const bar = screen.getByRole("group", { name: "Rest timer" });
    expect(within(bar).getByRole("timer").textContent).toBe("2:00");

    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    await user.click(await screen.findByRole("button", { name: "Finish" }));
    await screen.findByText("Workout saved.");
    expect((await db.exercises.get(seeded.bench.id))?.defaultRestSec).toBe(120);

    view.unmount();
    setSearchParams(`id=${encodeURIComponent(seeded.session.id)}`);
    render(withAppShell(<HistoryEntryScreen />, { db }));
    expect(await screen.findByText(/rest 120s/)).toBeTruthy();
  });

  it("keeps Rest 90s and 1:30 when Bench press's rest changes to 45 in Edit exercise", async () => {
    const { db, bench } = await renderScreen();

    await db.exercises.update(bench.id, { defaultRestSec: 45 });

    await waitFor(async () =>
      expect((await db.exercises.get(bench.id))?.defaultRestSec).toBe(45),
    );
    expect(screen.getByText("Rest 90s")).toBeTruthy();
    const bar = screen.getByRole("group", { name: "Rest timer" });
    expect(within(bar).getByRole("timer").textContent).toBe("1:30");
  });
});

describe("accessibility (criterion 6)", () => {
  it("has no detectable violations with a current and a dimmed section", async () => {
    const { container } = await renderScreen();

    expect(screen.getByText("Rest 90s")).toBeTruthy();
    expect(screen.getByText("Rest 60s")).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });
});
