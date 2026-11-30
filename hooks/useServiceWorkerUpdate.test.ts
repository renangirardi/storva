import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionActivity } from "@/lib/domain/shouldShowUpdateBanner";
import type {
  ServiceWorkerStatus,
  ServiceWorkerUpdater,
} from "@/lib/platform/createServiceWorkerUpdater";
import {
  useServiceWorkerUpdate,
  type UseServiceWorkerUpdateOptions,
} from "./useServiceWorkerUpdate";

const LAUNCH = new Date("2026-11-30T10:00:00.000Z");
const MINUTE_MS = 60 * 1000;

interface StubUpdater extends ServiceWorkerUpdater {
  checkForUpdate: ReturnType<typeof vi.fn<() => Promise<void>>>;
  activateUpdate: ReturnType<typeof vi.fn<() => boolean>>;
  setStatus(patch: Partial<ServiceWorkerStatus>): void;
}

function createStubUpdater(
  initial: Partial<ServiceWorkerStatus> = {},
): StubUpdater {
  let status: ServiceWorkerStatus = {
    registered: true,
    controlled: true,
    updateWaiting: false,
    ...initial,
  };
  const listeners = new Set<() => void>();
  return {
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    checkForUpdate: vi.fn(async () => {}),
    activateUpdate: vi.fn(() => true),
    dispose: vi.fn(),
    setStatus(patch) {
      act(() => {
        status = { ...status, ...patch };
        for (const listener of listeners) {
          listener();
        }
      });
    },
  };
}

/** A session check whose fresh read can be changed by the test. */
function sessionCheck(initial: SessionActivity) {
  const check = { current: initial };
  return {
    check,
    recheck: vi.fn(async () => check.current),
  };
}

function renderUpdateHook(
  updater: ServiceWorkerUpdater,
  sessionActivity: SessionActivity,
  recheck: () => Promise<SessionActivity> = async () => sessionActivity,
) {
  return renderHook(
    (props: UseServiceWorkerUpdateOptions) => useServiceWorkerUpdate(props),
    {
      initialProps: {
        sessionActivity,
        recheckSessionActivity: recheck,
        updater,
      },
    },
  );
}

function setOnline(online: boolean): void {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
}

function returnToForeground(): void {
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function advanceClockMinutes(minutes: number): void {
  vi.setSystemTime(new Date(Date.now() + minutes * MINUTE_MS));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(LAUNCH);
  setOnline(true);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useServiceWorkerUpdate", () => {
  describe("offline readiness (criterion 6)", () => {
    it("is not offline-ready while no service worker controls the page", () => {
      const { result } = renderUpdateHook(
        createStubUpdater({ controlled: false }),
        "idle",
      );

      expect(result.current.offlineReady).toBe(false);
    });

    it("becomes offline-ready when a service worker takes control", () => {
      const updater = createStubUpdater({ controlled: false });
      const { result } = renderUpdateHook(updater, "idle");

      updater.setStatus({ controlled: true });

      expect(result.current.offlineReady).toBe(true);
    });

    it("is inert when the browser has no Service Worker API (next dev)", () => {
      const { result } = renderHook(() =>
        useServiceWorkerUpdate({
          sessionActivity: "idle",
          recheckSessionActivity: async () => "idle",
        }),
      );

      expect(result.current.offlineReady).toBe(false);
      expect(result.current.showBanner).toBe(false);
    });
  });

  describe("update checks (criteria 7 and 8)", () => {
    it("checks for an update at launch when online", () => {
      const updater = createStubUpdater();

      renderUpdateHook(updater, "idle");

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(1);
    });

    it("waits for the registration before the launch check", () => {
      const updater = createStubUpdater({ registered: false });
      renderUpdateHook(updater, "idle");
      expect(updater.checkForUpdate).not.toHaveBeenCalled();

      updater.setStatus({ registered: true });

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(1);
    });

    it("makes no launch check while offline", () => {
      setOnline(false);
      const updater = createStubUpdater();

      renderUpdateHook(updater, "idle");

      expect(updater.checkForUpdate).not.toHaveBeenCalled();
    });

    it("makes no foreground check while offline, however long it has been", () => {
      setOnline(false);
      const updater = createStubUpdater();
      renderUpdateHook(updater, "idle");

      advanceClockMinutes(180);
      returnToForeground();

      expect(updater.checkForUpdate).not.toHaveBeenCalled();
    });

    it("skips a foreground check less than 60 minutes after the last one", () => {
      const updater = createStubUpdater();
      renderUpdateHook(updater, "idle");

      advanceClockMinutes(59);
      returnToForeground();

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(1);
    });

    it("checks again on returning to the foreground after 60 minutes", () => {
      const updater = createStubUpdater();
      renderUpdateHook(updater, "idle");

      advanceClockMinutes(60);
      returnToForeground();

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(2);
    });

    it("measures the 60 minutes from the last check, not from launch", () => {
      const updater = createStubUpdater();
      renderUpdateHook(updater, "idle");
      advanceClockMinutes(60);
      returnToForeground();

      advanceClockMinutes(30);
      returnToForeground();

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(2);
    });

    it("checks on the first foreground return when the launch was offline", () => {
      setOnline(false);
      const updater = createStubUpdater();
      renderUpdateHook(updater, "idle");

      setOnline(true);
      returnToForeground();

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(1);
    });

    it("ignores the app going to the background", () => {
      const updater = createStubUpdater();
      renderUpdateHook(updater, "idle");
      advanceClockMinutes(90);
      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

      returnToForeground();

      expect(updater.checkForUpdate).toHaveBeenCalledTimes(1);
    });
  });

  describe("banner visibility", () => {
    it("shows the banner when an update is waiting and no session is running", async () => {
      const { result } = renderUpdateHook(
        createStubUpdater({ updateWaiting: true }),
        "idle",
      );

      await waitFor(() => expect(result.current.showBanner).toBe(true));
    });

    it("does not show the banner when no update is waiting", () => {
      const { result } = renderUpdateHook(createStubUpdater(), "idle");

      expect(result.current.showBanner).toBe(false);
    });

    it("shows the banner as soon as an update starts waiting", async () => {
      const updater = createStubUpdater();
      const { result } = renderUpdateHook(updater, "idle");

      updater.setStatus({ updateWaiting: true });

      await waitFor(() => expect(result.current.showBanner).toBe(true));
    });

    it("hides the banner while a session is in progress (criterion 12)", async () => {
      const { check, recheck } = sessionCheck("in-progress");
      const { result } = renderUpdateHook(
        createStubUpdater({ updateWaiting: true }),
        "in-progress",
        recheck,
      );

      await waitFor(() => expect(recheck).toHaveBeenCalled());
      expect(check.current).toBe("in-progress");
      expect(result.current.showBanner).toBe(false);
    });

    it("shows the banner without a restart once the session ends (criterion 12)", async () => {
      const { check, recheck } = sessionCheck("in-progress");
      const updater = createStubUpdater({ updateWaiting: true });
      const { result, rerender } = renderUpdateHook(
        updater,
        "in-progress",
        recheck,
      );
      await waitFor(() => expect(recheck).toHaveBeenCalled());

      check.current = "idle";
      rerender({
        sessionActivity: "idle",
        recheckSessionActivity: recheck,
        updater,
      });

      await waitFor(() => expect(result.current.showBanner).toBe(true));
    });

    it("hides the banner when a fresh read finds a session the live query missed", async () => {
      const { check, recheck } = sessionCheck("idle");
      const updater = createStubUpdater({ updateWaiting: true });
      const { result } = renderUpdateHook(updater, "idle", recheck);
      await waitFor(() => expect(result.current.showBanner).toBe(true));

      check.current = "in-progress";
      returnToForeground();

      await waitFor(() => expect(result.current.showBanner).toBe(false));
    });

    it("does not show the banner while session activity is unknown", async () => {
      const recheck = vi.fn(async (): Promise<SessionActivity> => "unknown");
      const { result } = renderUpdateHook(
        createStubUpdater({ updateWaiting: true }),
        "unknown",
        recheck,
      );

      await waitFor(() => expect(recheck).toHaveBeenCalled());
      expect(result.current.showBanner).toBe(false);
    });

    it("shows the banner while the database is blocked (criterion 18)", async () => {
      const { result } = renderUpdateHook(
        createStubUpdater({ updateWaiting: true }),
        "unavailable",
      );

      await waitFor(() => expect(result.current.showBanner).toBe(true));
    });
  });

  describe("Later (criterion 11)", () => {
    it("hides the banner for the rest of this app run", async () => {
      const updater = createStubUpdater({ updateWaiting: true });
      const { result } = renderUpdateHook(updater, "idle");
      await waitFor(() => expect(result.current.showBanner).toBe(true));

      act(() => result.current.later());
      advanceClockMinutes(120);
      returnToForeground();

      expect(result.current.showBanner).toBe(false);
    });

    it("shows the banner again on the next launch while the update still waits", async () => {
      const updater = createStubUpdater({ updateWaiting: true });
      const firstRun = renderUpdateHook(updater, "idle");
      await waitFor(() =>
        expect(firstRun.result.current.showBanner).toBe(true),
      );
      act(() => firstRun.result.current.later());
      firstRun.unmount();

      const nextRun = renderUpdateHook(updater, "idle");

      await waitFor(() => expect(nextRun.result.current.showBanner).toBe(true));
    });
  });

  describe("Reload (criteria 10, 13 and 14)", () => {
    it("activates the waiting worker when no session is running", async () => {
      const updater = createStubUpdater({ updateWaiting: true });
      const { result } = renderUpdateHook(updater, "idle");

      await act(() => result.current.reload());

      expect(updater.activateUpdate).toHaveBeenCalledTimes(1);
    });

    it("does not reload and hides the banner when a session started after the banner appeared", async () => {
      const { check, recheck } = sessionCheck("idle");
      const updater = createStubUpdater({ updateWaiting: true });
      const { result } = renderUpdateHook(updater, "idle", recheck);
      await waitFor(() => expect(result.current.showBanner).toBe(true));

      check.current = "in-progress";
      await act(() => result.current.reload());

      expect(updater.activateUpdate).not.toHaveBeenCalled();
      expect(result.current.showBanner).toBe(false);
    });

    it("does not reload when the tap-time session check fails", async () => {
      const { check, recheck } = sessionCheck("idle");
      const updater = createStubUpdater({ updateWaiting: true });
      const { result } = renderUpdateHook(updater, "idle", recheck);

      check.current = "unknown";
      await act(() => result.current.reload());

      expect(updater.activateUpdate).not.toHaveBeenCalled();
    });

    it("activates the update while the database is blocked", async () => {
      const updater = createStubUpdater({ updateWaiting: true });
      const { result } = renderUpdateHook(updater, "unavailable");

      await act(() => result.current.reload());

      expect(updater.activateUpdate).toHaveBeenCalledTimes(1);
    });

    it("never activates an update without a Reload tap", async () => {
      const updater = createStubUpdater({ updateWaiting: false });
      const { result } = renderUpdateHook(updater, "idle");

      updater.setStatus({ updateWaiting: true });
      await waitFor(() => expect(result.current.showBanner).toBe(true));
      advanceClockMinutes(120);
      returnToForeground();
      updater.setStatus({ controlled: false });
      updater.setStatus({ controlled: true });
      act(() => result.current.later());

      expect(updater.activateUpdate).not.toHaveBeenCalled();
    });
  });
});
