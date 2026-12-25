import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  SAME_DAY,
  seedPushDaySession,
  storeRestSec,
} from "@/testing/sessionFixtures";
import { SAFE_AREA_BOTTOM } from "@/styles/restTimer";
import { sizing, spacing } from "@/styles/tokens";
import SessionScreen from "./SessionScreen";

// rest-timer-bar-compact, criteria 1, 3 and 4, against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-rest-compact-test");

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
  await seedPushDaySession(db);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(withAppShell(<SessionScreen />, { db }));
  await screen.findByRole("button", { name: "Finish workout" });
  await act(async () => {});
  return { db, user };
}

const bar = () => screen.getByRole("group", { name: "Rest timer" });
const timer = () => within(bar()).getByRole("timer");
const start = () => within(bar()).getByRole("button", { name: "Start rest" });

function expectNoTitle() {
  expect(bar().textContent).not.toMatch(
    /Bench press|Running|Rest for|No rest for|All exercises done/,
  );
  expect(timer().getAttribute("aria-label")).toBe("Rest time left");
}

describe("the bar has no title (criterion 1)", () => {
  it("shows no exercise name idle, running, over, at rest 0 and all done", async () => {
    const { db, user } = await renderScreen();
    expectNoTitle();

    await user.click(start());
    expectNoTitle();
    expect(
      within(bar()).getByRole("button", { name: "Stop rest" }),
    ).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(90_000);
    });
    expect(within(bar()).getByRole("status").textContent).toBe("Rest over");
    expectNoTitle();

    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Bench press" }),
    );
    await waitFor(() => expect(timer().textContent).toBe("1:00"));
    await storeRestSec(db, 1, 0);
    await waitFor(() => expect(timer().textContent).toBe("0:00"));
    expectNoTitle();

    await user.click(
      screen.getByRole("button", { name: "Mark exercise done, Running" }),
    );
    await waitFor(() => expect(timer().textContent).toBe("0:00"));
    expect(start().getAttribute("aria-disabled")).toBe("true");
    expectNoTitle();
    expect(within(bar()).getByRole("status").textContent).toBe("");
  });
});

describe("the bar has no title with Bench press stored at rest 0 (criterion 1)", () => {
  it("shows 0:00, Start unavailable and no name on a fresh idle bar", async () => {
    const { db } = await renderScreen();
    await storeRestSec(db, 0, 0);

    expect(await screen.findByText("Rest 0s")).toBeTruthy();
    await waitFor(() => expect(timer().textContent).toBe("0:00"));
    expect(start().getAttribute("aria-disabled")).toBe("true");
    expectNoTitle();
    expect(within(bar()).getByRole("status").textContent).toBe("");
  });

  it("shows 0:00 and no name when the rest is stored as 0 after a stopped run", async () => {
    const { db, user } = await renderScreen();
    await user.click(start());
    await user.click(within(bar()).getByRole("button", { name: "Stop rest" }));
    await storeRestSec(db, 0, 0);

    await waitFor(() => expect(timer().textContent).toBe("0:00"));
    expect(start().getAttribute("aria-disabled")).toBe("true");
    expectNoTitle();
  });
});

describe("the bar is compact (criteria 3 and 4)", () => {
  it("pads the top and bottom by spacing.xs and the inline by spacing.sm", async () => {
    await renderScreen();

    expect(bar().style.paddingTop).toBe(`${spacing.xs}px`);
    expect(bar().style.paddingBottom).toBe(
      `calc(${spacing.xs}px + ${SAFE_AREA_BOTTOM})`,
    );
    expect(bar().style.getPropertyValue("padding-inline")).toBe(
      `${spacing.sm}px`,
    );
  });

  it("reserves 97px, keeps a 48px touch target and the scroll padding", async () => {
    await renderScreen();

    const reserved = `calc(97px + ${SAFE_AREA_BOTTOM})`;
    await waitFor(() =>
      expect(
        document.documentElement.style.getPropertyValue(
          "scroll-padding-bottom",
        ),
      ).toBe(reserved),
    );
    expect(start().style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(start().style.minWidth).toBe(`${sizing.touchTarget}px`);
  });
});
