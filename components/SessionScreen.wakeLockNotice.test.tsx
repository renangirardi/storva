import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { FakeWakeLock } from "@/testing/fakeWakeLock";
import {
  advance,
  bar,
  noAlert,
  notice,
  NOTICE_REFUSED,
  NOTICE_UNSUPPORTED,
  renderScreen,
  setUpWakeLockScreen,
  startButton,
  statusCount,
  stopButton,
  tearDownWakeLockScreen,
  wakeLockWarnings,
} from "@/testing/wakeLockScreen";

// rest-timer-wake-lock, criterion 5: the notice, against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

afterEach(tearDownWakeLockScreen);

const flush = () => act(async () => {});

describe("without navigator.wakeLock", () => {
  it("shows the unsupported notice only while a run is going, run after run", async () => {
    setUpWakeLockScreen({ supported: false });
    const { user, container } = await renderScreen();
    expect(notice().textContent).toBe("");

    await user.click(startButton());
    expect(notice().textContent).toBe(NOTICE_UNSUPPORTED);
    expect(within(bar()).getByRole("timer").textContent).toBe("1:30");
    advance(1000);
    expect(within(bar()).getByRole("timer").textContent).toBe("1:29");
    expect(await axe(container)).toHaveNoViolations();

    await user.click(stopButton());
    expect(notice().textContent).toBe("");

    await user.click(startButton());
    expect(notice().textContent).toBe(NOTICE_UNSUPPORTED);
    advance(90_000);
    expect(within(bar()).getByRole("status").textContent).toBe("Rest over");
    expect(notice().textContent).toBe("");

    await user.click(startButton());
    expect(notice().textContent).toBe(NOTICE_UNSUPPORTED);
    expect(wakeLockWarnings()).toHaveLength(1);
  });

  it("is a polite live line after the button row, with one status and no alert", async () => {
    setUpWakeLockScreen({ supported: false });
    const { user } = await renderScreen();
    await user.click(startButton());
    const line = notice();
    expect(line.tagName).toBe("P");
    expect(line.getAttribute("aria-live")).toBe("polite");
    expect(line.hasAttribute("role")).toBe(false);
    const row = within(bar()).getByRole("timer").parentElement as HTMLElement;
    expect(row.nextElementSibling).toBe(line);
    expect(statusCount()).toBe(1);
    expect(noAlert()).toBe(true);
  });
});

describe("with a refused request", () => {
  it("shows the refused notice, logs once per page load and clears with the run", async () => {
    const wake = setUpWakeLockScreen() as FakeWakeLock;
    const { user, container } = await renderScreen();
    const refuse = async () => {
      await user.click(startButton());
      wake.reject(new DOMException("no", "NotAllowedError"));
      await flush();
    };

    await refuse();
    expect(notice().textContent).toBe(NOTICE_REFUSED);
    expect(statusCount()).toBe(1);
    expect(noAlert()).toBe(true);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(stopButton());
    expect(notice().textContent).toBe("");
    await refuse();
    expect(notice().textContent).toBe(NOTICE_REFUSED);
    expect(wake.requests).toHaveLength(2);
    expect(wakeLockWarnings()).toHaveLength(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats a throwing request like a refusal", async () => {
    const wake = setUpWakeLockScreen() as FakeWakeLock;
    wake.request = () => {
      throw new Error("sync");
    };
    const { user } = await renderScreen();
    await user.click(startButton());
    await waitFor(() => expect(notice().textContent).toBe(NOTICE_REFUSED));
  });
});
