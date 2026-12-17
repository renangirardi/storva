import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeWakeLock } from "@/testing/fakeWakeLock";
import { openField } from "@/testing/sessionFields";
import {
  advance,
  markBenchDone,
  notice,
  NOTICE_REFUSED,
  renderScreen,
  setUpWakeLockScreen,
  setVisibility,
  startButton,
  stopButton,
  tearDownWakeLockScreen,
  bar,
} from "@/testing/wakeLockScreen";

// rest-timer-wake-lock, criteria 2 to 4, against a real database.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

let wake: FakeWakeLock;
beforeEach(() => {
  wake = setUpWakeLockScreen() as FakeWakeLock;
});
afterEach(tearDownWakeLockScreen);

const flush = () => act(async () => {});
const released = () => wake.sentinels.map((s) => s.releaseCalls);

async function startAndGrant(
  user: Awaited<ReturnType<typeof renderScreen>>["user"],
) {
  await user.click(startButton());
  wake.grant();
  await flush();
}

describe("held exactly while running (criterion 2)", () => {
  it("requests nothing at mount, idle or on an unavailable Start", async () => {
    const { user } = await renderScreen();
    expect(wake.requests).toHaveLength(0);
    await markBenchDone(user);
    await waitFor(() => within(bar()).getByText("Rest for Running"));
    expect(wake.requests).toHaveLength(0);
    const input = openField("Rest (seconds) for Running");
    await user.clear(input);
    await user.type(input, "0");
    await user.click(document.body);
    await waitFor(() => within(bar()).getByText("No rest for Running"));

    await user.click(startButton());

    expect(wake.requests).toHaveLength(0);
  });

  it("makes one request for the screen on Start, with no notice once granted", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    expect(wake.requests).toHaveLength(1);
    expect(wake.requests[0].type).toBe("screen");
    expect(notice().textContent).toBe("");
    expect(released()).toEqual([0]);
  });

  it("releases once on Stop, with nothing pending", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    advance(10_000);
    await user.click(stopButton());
    expect(released()).toEqual([1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("releases once at Rest over, and requests nothing after it", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    advance(90_000);
    expect(released()).toEqual([1]);
    advance(600_000);
    await flush();
    expect(vi.getTimerCount()).toBe(0);
    expect(wake.requests).toHaveLength(1);
  });

  it("releases once when the screen unmounts mid-run", async () => {
    const { user, unmount } = await renderScreen();
    await startAndGrant(user);
    const errors = vi.spyOn(console, "error");
    unmount();
    expect(released()).toEqual([1]);
    expect(vi.getTimerCount()).toBe(0);
    expect(errors).not.toHaveBeenCalled();
  });

  it("releases once when Finish is confirmed mid-run", async () => {
    const { user } = await renderScreen();
    await user.click(
      screen.getByRole("checkbox", { name: /Done, set 1 of Bench press/ }),
    );
    await startAndGrant(user);
    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Finish",
      }),
    );
    await waitFor(() => expect(released()).toEqual([1]));
    await flush();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("releases once when Discard is confirmed mid-run", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    await user.click(screen.getByRole("button", { name: "Discard workout" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Discard",
      }),
    );
    await waitFor(() => expect(released()).toEqual([1]));
    await flush();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("no double requests (criterion 3)", () => {
  it("makes one request for Start, Stop, Start while pending, then keeps the grant", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    await user.click(stopButton());
    await user.click(startButton());
    expect(wake.requests).toHaveLength(1);
    wake.grant();
    await flush();
    expect(released()).toEqual([0]);
    await user.click(stopButton());
    expect(released()).toEqual([1]);
  });

  it("releases a lock granted after Stop at once", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    await user.click(stopButton());
    wake.grant();
    await flush();
    expect(released()).toEqual([1]);
  });

  it("ignores visibility changes while held or pending", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    setVisibility("visible");
    wake.grant();
    await flush();
    setVisibility("visible");
    setVisibility("visible");
    expect(wake.requests).toHaveLength(1);
  });

  it("shows nothing for a rejection that arrives after Stop", async () => {
    const { user } = await renderScreen();
    await user.click(startButton());
    await user.click(stopButton());
    wake.reject(new DOMException("no", "NotAllowedError"));
    await flush();
    expect(notice().textContent).toBe("");
  });
});

describe("hidden and back (criterion 4)", () => {
  it("shows no notice when hidden, and requests once when visible again", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    advance(20_000);
    setVisibility("hidden");
    wake.sentinels[0].fire();
    await flush();
    expect(notice().textContent).toBe("");
    advance(30_000);
    setVisibility("visible");
    expect(wake.requests).toHaveLength(2);
    wake.grant();
    await flush();
    expect(notice().textContent).toBe("");
  });

  it("makes no request on a return after the end, or while idle", async () => {
    const { user } = await renderScreen();
    setVisibility("visible");
    expect(wake.requests).toHaveLength(0);
    await startAndGrant(user);
    setVisibility("hidden");
    wake.sentinels[0].fire();
    act(() => vi.setSystemTime(1_200_000));
    setVisibility("visible");
    expect(screen.getByText("Rest over")).toBeTruthy();
    expect(wake.requests).toHaveLength(1);
  });

  it("shows the refused notice for a lock lost while visible, and requests on the next return", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    advance(30_000);
    act(() => wake.sentinels[0].fire());
    expect(notice().textContent).toBe(NOTICE_REFUSED);
    expect(wake.requests).toHaveLength(1);
    advance(10_000);
    setVisibility("hidden");
    setVisibility("visible");
    expect(wake.requests).toHaveLength(2);
    wake.grant();
    await flush();
    expect(notice().textContent).toBe("");
  });

  it("is not disturbed by the browser's late release event", async () => {
    const { user } = await renderScreen();
    await startAndGrant(user);
    await user.click(stopButton());
    act(() => wake.sentinels[0].fire());
    expect(notice().textContent).toBe("");
    expect(wake.requests).toHaveLength(1);
    fireEvent(document, new Event("visibilitychange"));
    expect(wake.requests).toHaveLength(1);
  });
});
