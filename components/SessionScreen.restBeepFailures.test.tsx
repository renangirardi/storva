import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { FakeAudioContext } from "@/testing/fakeAudioContext";
import { restBeeperWithReset } from "@/testing/pageBeeperReset";
import {
  advance,
  beepWarnings,
  oscillators,
  renderScreen,
  setUpBeepScreen,
  setVisibility,
  startButton,
  status,
  stopButton,
  tearDownBeepScreen,
  vibrate,
} from "@/testing/restBeepScreen";

// rest-timer-beep, criteria 4, 5 and 6 (axe), against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));
vi.mock("@/lib/platform/restBeeper", (importOriginal) =>
  restBeeperWithReset(importOriginal),
);

beforeEach(setUpBeepScreen);
afterEach(tearDownBeepScreen);

describe("silent when it ends hidden (criterion 4)", () => {
  it("(a) ends hidden with ticks running: no tone then, none on return", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(80_000);
    setVisibility("hidden");
    advance(10_000);
    expect(oscillators()).toHaveLength(0);

    advance(110_000);
    setVisibility("visible");

    expect(status().textContent).toBe("Rest over");
    expect(oscillators()).toHaveLength(0);
  });

  it("(b) ends on return after no ticks while hidden: Rest over, no tone", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(80_000);
    setVisibility("hidden");
    vi.setSystemTime(1_200_000);

    setVisibility("visible");

    expect(status().textContent).toBe("Rest over");
    expect(oscillators()).toHaveLength(0);
  });

  it("(c) hidden and visible again before zero: three tones at zero", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(20_000);
    setVisibility("hidden");
    advance(30_000);
    setVisibility("visible");
    advance(40_000);

    expect(status().textContent).toBe("Rest over");
    expect(oscillators()).toHaveLength(3);
  });

  it("stays silent after remount while hidden, and beeps in a later visible run", async () => {
    const { user } = await renderScreen({ visible: false });
    await user.click(startButton());
    advance(90_000);
    expect(oscillators()).toHaveLength(0);

    setVisibility("visible");
    await user.click(startButton());
    advance(90_000);
    expect(oscillators()).toHaveLength(3);
  });
});

describe("no vibration; failures are harmless (criterion 5)", () => {
  it("never calls navigator.vibrate in a visible run", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(90_000);
    expect(status().textContent).toBe("Rest over");
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("never calls navigator.vibrate in a run that ends hidden", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    setVisibility("hidden");
    advance(90_000);
    setVisibility("visible");
    expect(status().textContent).toBe("Rest over");
    expect(vibrate).not.toHaveBeenCalled();
  });

  async function runWithBrokenAudio(user: ReturnType<typeof userEvent.setup>) {
    await user.click(startButton());
    advance(10_000);
    await user.click(stopButton());
    expect(status().textContent).toBe("");

    await user.click(startButton());
    advance(90_000);
    await act(async () => {});
    expect(status().textContent).toBe("Rest over");
    await user.click(startButton());
    advance(90_000);
    await act(async () => {});
    expect(status().textContent).toBe("Rest over");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(beepWarnings()).toHaveLength(1);
  }

  it("behaves as before with no AudioContext, with one warn", async () => {
    const scope = window as unknown as Record<string, unknown>;
    scope.AudioContext = undefined;
    scope.webkitAudioContext = undefined;
    const { user } = await renderScreen();
    await runWithBrokenAudio(user);
  });

  it("behaves as before when the constructor throws, with one warn", async () => {
    FakeAudioContext.constructorError = new Error("blocked");
    const { user } = await renderScreen();
    await runWithBrokenAudio(user);
  });

  it("behaves as before when resume rejects, with one warn", async () => {
    FakeAudioContext.resumeError = new Error("not allowed");
    const { user } = await renderScreen();
    await runWithBrokenAudio(user);
  });

  it("beeps again once a failed context recovers", async () => {
    FakeAudioContext.constructorError = new Error("blocked");
    const { user } = await renderScreen();
    await user.click(startButton());
    await user.click(stopButton());
    FakeAudioContext.constructorError = null;

    await user.click(startButton());
    advance(90_000);

    expect(oscillators()).toHaveLength(3);
    expect(beepWarnings()).toHaveLength(1);
  });
});

describe("no accessibility regression (criterion 6)", () => {
  it("has no axe violations in Rest over", async () => {
    const { user, container } = await renderScreen();
    await user.click(startButton());
    advance(90_000);
    expect(status().textContent).toBe("Rest over");

    expect(await axe(container)).toHaveNoViolations();
  });
});
