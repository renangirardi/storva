import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  advance,
  bar,
  markBenchDone,
  renderScreen,
  setUpWakeLockScreen,
  startButton,
  tearDownWakeLockScreen,
} from "@/testing/wakeLockScreen";

// rest-timer-bar-compact, edge cases, against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const NAMES = /Bench press|Running|Rest for|No rest for|All exercises done/;

beforeEach(() => {
  setUpWakeLockScreen({ supported: false });
});
afterEach(tearDownWakeLockScreen);

describe("the bar's edge cases without a title", () => {
  it("keeps counting the run, with no name, when Bench press is marked done mid-run", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(30_000);
    expect(within(bar()).getByRole("timer").textContent).toBe("1:00");

    await markBenchDone(user);
    await act(async () => {});
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: /Mark exercise not done, Bench press/,
        }),
      ).toBeTruthy(),
    );

    expect(within(bar()).getByRole("timer").textContent).toBe("1:00");
    expect(
      within(bar()).getByRole("button", { name: "Stop rest" }),
    ).toBeTruthy();
    expect(bar().textContent).not.toMatch(NAMES);
  });
});
