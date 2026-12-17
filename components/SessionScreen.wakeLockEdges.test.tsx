import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { restBeeperWithReset } from "@/testing/pageBeeperReset";
import { FakeWakeLock } from "@/testing/fakeWakeLock";
import {
  advance,
  notice,
  NOTICE_REFUSED,
  oscillators,
  renderScreen,
  setUpWakeLockScreen,
  setVisibility,
  startButton,
  status,
  stopButton,
  tearDownWakeLockScreen,
  wakeLockWarnings,
} from "@/testing/wakeLockScreen";

// rest-timer-wake-lock, edge and failure cases, against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));
vi.mock("@/lib/platform/restBeeper", (importOriginal) =>
  restBeeperWithReset(importOriginal),
);

let wake: FakeWakeLock;
beforeEach(() => {
  wake = setUpWakeLockScreen() as FakeWakeLock;
});
afterEach(tearDownWakeLockScreen);

const flush = () => act(async () => {});
const released = () => wake.sentinels.map((s) => s.releaseCalls);

describe("failures are harmless (criterion 5, Scope item 9)", () => {
  it("swallows a rejecting release without a notice, a log or a thrown error", async () => {
    FakeWakeLock.releaseError = new Error("gone");
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.grant();
    await flush();
    await user.click(stopButton());
    await flush();
    expect(released()).toEqual([1]);
    expect(notice().textContent).toBe("");
    expect(wakeLockWarnings()).toHaveLength(0);
  });

  it("logs the reason and the error name once, with the refused request", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    const line = JSON.parse(String(wakeLockWarnings()[0][0]));
    expect(line.context).toEqual({
      reason: "refused",
      error: "NotAllowedError",
    });
  });

  it("keeps the countdown running and the notice clears at Rest over after a refusal", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    advance(30_000);
    expect(screen.getByRole("timer").textContent).toBe("1:00");
    advance(60_000);
    expect(status().textContent).toBe("Rest over");
    expect(notice().textContent).toBe("");
  });

  it("has no axe violations while the lock is held, and with a lost lock", async () => {
    const { user, container } = await renderScreen();
    await user.click(startButton());
    wake.grant();
    await flush();
    expect(await axe(container)).toHaveNoViolations();
    act(() => wake.sentinels[0].fire());
    expect(notice().textContent).toBe(NOTICE_REFUSED);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("interaction with the beep", () => {
  it("releases the lock and still plays the three tones at Rest over", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.grant();
    await flush();
    advance(90_000);
    expect(status().textContent).toBe("Rest over");
    expect(released()).toEqual([1]);
    expect(oscillators()).toHaveLength(3);
  });

  it("still plays the tones when the request was refused", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    advance(90_000);
    expect(oscillators()).toHaveLength(3);
  });

  it("plays no extra tone when the lock is lost or requested again", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.grant();
    await flush();
    act(() => wake.sentinels[0].fire());
    setVisibility("hidden");
    setVisibility("visible");
    expect(oscillators()).toHaveLength(0);
  });
});

describe("pending requests at the edges", () => {
  it("releases a lock granted while the page is hidden, and requests on return", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    advance(10_000);
    setVisibility("hidden");
    wake.grant();
    await flush();
    expect(released()).toEqual([1]);
    expect(notice().textContent).toBe("");
    setVisibility("visible");
    expect(wake.requests).toHaveLength(2);
  });

  it("ignores a rejection that arrives while the page is hidden", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    setVisibility("hidden");
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    expect(notice().textContent).toBe("");
  });

  it("releases a grant that arrives after unmount, with no React warning", async () => {
    const { user, unmount } = await renderScreen();
    await user.click(startButton());
    const errors = vi.spyOn(console, "error");
    unmount();
    wake.grant();
    await flush();
    expect(released()).toEqual([1]);
    expect(errors).not.toHaveBeenCalled();
  });

  it("ignores a rejection that arrives after unmount, with no React warning", async () => {
    const { user, unmount } = await renderScreen();
    await user.click(startButton());
    const errors = vi.spyOn(console, "error");
    unmount();
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    expect(errors).not.toHaveBeenCalled();
    expect(wakeLockWarnings()).toHaveLength(0);
  });

  it("makes one request in total for rapid Start, Stop, Start, Stop, Start", async () => {
    const { user } = await renderScreen();
    for (let i = 0; i < 2; i += 1) {
      await user.click(startButton());
      await user.click(stopButton());
    }
    await user.click(startButton());
    expect(wake.requests).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("requests again for the next run once the earlier one released", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    wake.grant();
    await flush();
    await user.click(stopButton());
    await user.click(startButton());
    expect(wake.requests).toHaveLength(2);
  });
});
