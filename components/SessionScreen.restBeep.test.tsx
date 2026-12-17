import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { restBeeperWithReset } from "@/testing/pageBeeperReset";
import { openField } from "@/testing/sessionFields";
import {
  ENDS_AT,
  START,
  advance,
  bar,
  contexts,
  markBenchDone,
  oscillators,
  renderScreen,
  setUpBeepScreen,
  setVisibility,
  startButton,
  status,
  stopButton,
  tearDownBeepScreen,
} from "@/testing/restBeepScreen";
import SessionScreen from "./SessionScreen";

// rest-timer-beep, criteria 2 and 3, against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));
vi.mock("@/lib/platform/restBeeper", (importOriginal) =>
  restBeeperWithReset(importOriginal),
);

beforeEach(setUpBeepScreen);
afterEach(tearDownBeepScreen);

describe("unlocked by the Start press (criterion 2)", () => {
  it("creates no context after mount", async () => {
    await renderScreen();
    expect(contexts()).toHaveLength(0);
  });

  it("creates no context when an unavailable Start is pressed", async () => {
    const { user } = await renderScreen();
    await markBenchDone(user);
    await waitFor(() => within(bar()).getByText("Rest for Running"));
    const input = openField("Rest (seconds) for Running");
    await user.clear(input);
    await user.type(input, "0");
    await user.click(document.body);
    await waitFor(() => within(bar()).getByText("No rest for Running"));

    await user.click(startButton());

    expect(contexts()).toHaveLength(0);
  });

  it("creates exactly one context and resumes it synchronously inside the press", async () => {
    await renderScreen();

    fireEvent.click(startButton());

    expect(contexts()).toHaveLength(1);
    expect(contexts()[0].resumeCalls).toBe(1);
    expect(oscillators()).toHaveLength(0);
  });

  it("keeps the same context across Stop and a second run, with no sound at the presses", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    await user.click(stopButton());
    expect(contexts()).toHaveLength(1);

    await user.click(startButton());

    expect(contexts()).toHaveLength(1);
    expect(oscillators()).toHaveLength(0);
    expect(contexts()[0].closeCalls).toBe(0);
  });

  it("reuses the context after the screen remounts without a reload", async () => {
    const { user, unmount, db } = await renderScreen();
    await user.click(startButton());
    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    unmount();

    render(withAppShell(<SessionScreen />, { db }));
    await waitFor(() => startButton());
    await user.click(startButton());

    expect(contexts()).toHaveLength(1);
    expect(oscillators()).toHaveLength(0);
  });
});

describe("beeps once at zero in the foreground (criterion 3)", () => {
  it("plays nothing before zero, then exactly three 880 Hz sine tones at Rest over", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(ENDS_AT - START - 250);
    expect(oscillators()).toHaveLength(0);

    advance(250);

    expect(status().textContent).toBe("Rest over");
    const tones = oscillators();
    expect(tones).toHaveLength(3);
    const first = tones[0].startedAt as number;
    tones.forEach((tone, index) => {
      expect(tone.type).toBe("sine");
      expect(tone.frequency).toBe(880);
      expect(tone.startedAt).toBeCloseTo(first + index * 0.25, 10);
      expect(
        (tone.stoppedAt as number) - (tone.startedAt as number),
      ).toBeCloseTo(0.15, 10);
      expect(tone.gainEvents.filter((event) => event.kind === "ramp")).toEqual([
        expect.objectContaining({ value: 0.6 }),
        expect.objectContaining({ value: 0 }),
      ]);
    });
  });

  it("starts no more tones on later ticks, a visibilitychange, or staying in Rest over", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(90_000);

    setVisibility("visible");
    advance(600_000);

    expect(oscillators()).toHaveLength(3);
  });

  it("starts none when Stop is pressed before zero", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(60_000);
    await user.click(stopButton());
    advance(120_000);
    expect(oscillators()).toHaveLength(0);
  });

  it("starts none when the screen unmounts mid-run", async () => {
    const { user, unmount } = await renderScreen();
    await user.click(startButton());
    advance(30_000);
    unmount();
    advance(120_000);
    expect(oscillators()).toHaveLength(0);
  });

  it("starts none when Finish leaves the session mid-run", async () => {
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

    advance(120_000);
    expect(oscillators()).toHaveLength(0);
  });

  it("beeps once for each of two consecutive runs left to zero", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(90_000);
    expect(oscillators()).toHaveLength(3);

    await user.click(startButton());
    advance(90_000);

    expect(oscillators()).toHaveLength(6);
    expect(contexts()).toHaveLength(1);
  });

  it("still beeps for a run started while the previous beep plays", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(90_000);
    advance(300);

    await user.click(startButton());
    advance(90_000);

    expect(oscillators()).toHaveLength(6);
  });

  it("resumes a context the system suspended mid-run before beeping", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    contexts()[0].state = "suspended";
    advance(90_000);

    expect(contexts()[0].resumeCalls).toBe(2);
    expect(oscillators()).toHaveLength(3);
  });

  it("beeps when the page is visible but not focused", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    advance(90_000);
    expect(oscillators()).toHaveLength(3);
  });
});
