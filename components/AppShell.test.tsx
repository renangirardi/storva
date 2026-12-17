import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Dexie from "dexie";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { axe } from "vitest-axe";
import NotFoundPage from "@/app/not-found";
import HomePage from "@/app/page";
import SettingsPage from "@/app/settings/page";
import { DATABASE_NAME, StorvaDatabase } from "@/lib/db/storvaDatabase";
import { PERSISTENCE_WARNING_TEXT } from "@/testing/appShellContext";
import {
  FakeServiceWorker,
  FakeServiceWorkerContainer,
} from "@/testing/fakeServiceWorker";
import {
  databaseExists,
  deleteRawDatabase,
  NEWER_NATIVE_VERSION,
  NEWER_SCHEMA_STORES,
  putRawRecord,
  readRawDatabase,
  upgradeRawDatabase,
} from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  loadSet,
  NEXT_DAY,
  pushDay,
  SAME_DAY,
  seedPushDaySession,
  sessionOf,
  setDeviceClock,
  unreadableRecord,
  withEntry,
} from "@/testing/sessionFixtures";
import AppShell from "./AppShell";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const NEWER_VERSION_MESSAGE =
  "Your data was saved by a newer version of storva. Connect to the internet and reopen storva to update.";
const UPDATE_BANNER_TEXT = "A new version of storva is ready.";
const SKIP_WAITING = { type: "SKIP_WAITING" };

// The shell keeps one Service Worker updater per window (a module-level
// singleton), so this file shares one fake container across its tests. It
// controls the page from the start, like a returning visit, and each test
// resets the waiting worker afterwards. No test fires `controllerchange`, so
// the shell never tries to reload the jsdom window.
const serviceWorker = new FakeServiceWorkerContainer({
  controller: new FakeServiceWorker("v1"),
});

beforeAll(() => {
  Object.defineProperty(navigator, "serviceWorker", {
    value: serviceWorker.asContainer(),
    configurable: true,
  });
});

afterEach(async () => {
  cleanup();
  act(() => {
    serviceWorker.registration.waiting = null;
    serviceWorker.registration.dispatchEvent(new Event("updatefound"));
  });
  delete (navigator as { storage?: unknown }).storage;
  // Back to jsdom's own value.
  delete (document as { visibilityState?: unknown }).visibilityState;
  vi.restoreAllMocks();
  await deleteRawDatabase(DATABASE_NAME);
});

function renderShell(children: ReactNode = <p>Screen content</p>) {
  return render(<AppShell>{children}</AppShell>);
}

function deployUpdate(): FakeServiceWorker {
  let worker: FakeServiceWorker | undefined;
  act(() => {
    worker = serviceWorker.deployUpdate("v2");
  });
  return worker!;
}

async function seedNewerDatabase(): Promise<void> {
  await upgradeRawDatabase(
    DATABASE_NAME,
    NEWER_NATIVE_VERSION,
    NEWER_SCHEMA_STORES,
  );
}

/** Runs `action` on its own connection, as another storva window would. */
async function inOtherWindow(
  action: (db: StorvaDatabase) => Promise<unknown>,
): Promise<void> {
  const db = new StorvaDatabase();
  try {
    await action(db);
  } finally {
    db.close();
  }
}

// The banner reads only `status`, so it must treat every in-progress record
// alike: a session storva can read and one it can't.
const IN_PROGRESS_RECORDS: [string, () => Record<string, unknown>][] = [
  [
    "a readable session",
    () => {
      const { workout, bench, running } = pushDay();
      return { ...sessionOf(workout, [bench, running]) };
    },
  ],
  ["an unreadable record", () => unreadableRecord()],
];

describe("AppShell", () => {
  describe("while the database opens", () => {
    it("shows a loading state instead of the screen", () => {
      renderShell();

      expect(screen.getByRole("status").textContent).toBe("Loading...");
      expect(screen.queryByText("Screen content")).toBeNull();
    });

    it("has no detectable accessibility violations", async () => {
      const { container } = renderShell();

      expect(await axe(container)).toHaveNoViolations();
      // Teardown only: let the first open (which seeds the default muscle
      // groups) finish before the database is deleted under it.
      await screen.findByText("Screen content");
    });
  });

  it("renders the screen once the database is open", async () => {
    renderShell();

    expect(await screen.findByText("Screen content")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows Offline use: Ready on Settings when a service worker controls the page", async () => {
    renderShell(<SettingsPage />);

    expect(await screen.findByText("Ready")).toBeTruthy();
  });

  describe("database newer than the code (criterion 18)", () => {
    it.each([
      ["Home", <HomePage key="home" />, "Workouts"],
      ["Settings", <SettingsPage key="settings" />, "Storage and offline"],
      ["Page not found", <NotFoundPage key="not-found" />, "Page not found"],
    ])(
      "shows only the newer-version block on %s",
      async (_route, page, routeMarker) => {
        await seedNewerDatabase();

        renderShell(page);

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toBe(NEWER_VERSION_MESSAGE);
        expect(screen.queryByText(routeMarker)).toBeNull();
        expect(
          screen.getAllByRole("button").map((button) => button.textContent),
        ).toEqual(["Check again"]);
      },
    );

    it("leaves the database's version, stores and records unchanged", async () => {
      await seedNewerDatabase();
      const before = await readRawDatabase(DATABASE_NAME);
      renderShell(<HomePage />);
      await screen.findByRole("alert");

      await userEvent.click(
        screen.getByRole("button", { name: "Check again" }),
      );
      await screen.findByRole("alert");
      cleanup();

      expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
    });

    it("does not record the persistence check in the newer database", async () => {
      await seedNewerDatabase();
      renderShell(<HomePage />);
      await screen.findByRole("alert");
      cleanup();

      expect((await readRawDatabase(DATABASE_NAME)).stores.meta).toEqual([]);
    });

    it("opens normally on Check again once the database is no longer newer", async () => {
      await seedNewerDatabase();
      renderShell();
      await screen.findByRole("alert");
      await deleteRawDatabase(DATABASE_NAME);

      await userEvent.click(
        screen.getByRole("button", { name: "Check again" }),
      );

      expect(await screen.findByText("Screen content")).toBeTruthy();
    });

    it("still shows the update banner when an update is waiting", async () => {
      await seedNewerDatabase();
      renderShell();
      await screen.findByRole("alert");

      deployUpdate();

      expect(await screen.findByText(UPDATE_BANNER_TEXT)).toBeTruthy();
      expect(screen.getByRole("alert").textContent).toBe(NEWER_VERSION_MESSAGE);
    });

    it("activates the update from the banner while blocked", async () => {
      await seedNewerDatabase();
      renderShell();
      await screen.findByRole("alert");
      const waiting = deployUpdate();
      await screen.findByText(UPDATE_BANNER_TEXT);

      await userEvent.click(screen.getByRole("button", { name: "Reload" }));

      await waitFor(() =>
        expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(
          SKIP_WAITING,
        ),
      );
    });

    it("has no detectable accessibility violations with the banner shown", async () => {
      await seedNewerDatabase();
      const { container } = renderShell();
      await screen.findByRole("alert");
      deployUpdate();
      await screen.findByText(UPDATE_BANNER_TEXT);

      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("any other open failure (criterion 19)", () => {
    it("shows the failure message with the error name and writes nothing", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(Dexie.prototype, "open").mockRejectedValue(
        new DOMException("Disk full", "QuotaExceededError"),
      );

      renderShell();

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain(
        "storva can't open its storage on this device.",
      );
      expect(alert.textContent).toContain("Error: QuotaExceededError");
      expect(screen.queryByText("Screen content")).toBeNull();
      expect(await databaseExists(DATABASE_NAME)).toBe(false);
    });
  });

  describe("database upgraded in another window (criterion 20)", () => {
    it("replaces the screen with the updated-elsewhere block and a Reload button", async () => {
      renderShell();
      await screen.findByText("Screen content");

      await act(() => upgradeRawDatabase(DATABASE_NAME, NEWER_NATIVE_VERSION));

      expect(screen.getByRole("alert").textContent).toBe(
        "storva was updated in another window. Reload to continue.",
      );
      expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
      expect(screen.queryByText("Screen content")).toBeNull();
    });
  });

  describe("update banner", () => {
    it("appears on the open screen when an update is waiting and no session runs (criterion 9)", async () => {
      renderShell();
      await screen.findByText("Screen content");

      deployUpdate();

      const banner = await screen.findByText(UPDATE_BANNER_TEXT);
      expect(banner.closest("[role='status']")).toBeTruthy();
      expect(screen.getByText("Screen content")).toBeTruthy();
    });

    describe.each(IN_PROGRESS_RECORDS)("with %s", (_label, build) => {
      beforeEach(() => {
        // The start day, so the launch check does not expire the session.
        setDeviceClock(SAME_DAY);
        vi.spyOn(console, "warn").mockImplementation(() => {});
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it("is suppressed and appears without a restart when it ends (criterion 12, workout-session criterion 24k)", async () => {
        const record = build();
        await inOtherWindow((db) => addRawSessions(db, record));
        renderShell(<HomePage />);
        // Home has read the record, so the shell's own query has answered.
        await screen.findByRole("heading", { name: "Workout in progress" });
        deployUpdate();
        expect(screen.queryByText(UPDATE_BANNER_TEXT)).toBeNull();

        await act(() =>
          inOtherWindow((db) => db.workoutSessions.delete(record.id as string)),
        );

        expect(await screen.findByText(UPDATE_BANNER_TEXT)).toBeTruthy();
      });

      it("does not reload and hides when it started after the banner appeared (criterion 13)", async () => {
        renderShell();
        await screen.findByText("Screen content");
        const waiting = deployUpdate();
        await screen.findByText(UPDATE_BANNER_TEXT);
        await putRawRecord(DATABASE_NAME, "workout_sessions", build());

        await userEvent.click(screen.getByRole("button", { name: "Reload" }));

        await waitFor(() =>
          expect(screen.queryByText(UPDATE_BANNER_TEXT)).toBeNull(),
        );
        expect(waiting.postMessage).not.toHaveBeenCalled();
      });
    });

    it("hides on Later and leaves the waiting worker alone (criteria 11 and 14)", async () => {
      renderShell();
      await screen.findByText("Screen content");
      const waiting = deployUpdate();
      await screen.findByText(UPDATE_BANNER_TEXT);

      await userEvent.click(screen.getByRole("button", { name: "Later" }));

      expect(screen.queryByText(UPDATE_BANNER_TEXT)).toBeNull();
      expect(waiting.postMessage).not.toHaveBeenCalled();
    });

    it("tells the waiting worker to activate on Reload when no session runs (criterion 10)", async () => {
      renderShell();
      await screen.findByText("Screen content");
      const waiting = deployUpdate();
      await screen.findByText(UPDATE_BANNER_TEXT);

      await userEvent.click(screen.getByRole("button", { name: "Reload" }));

      await waitFor(() =>
        expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(
          SKIP_WAITING,
        ),
      );
    });
  });

  describe("persistent storage (criteria 16 and 17)", () => {
    it("records the check in meta and shows the Home banner when persistence is denied", async () => {
      Object.defineProperty(navigator, "storage", {
        value: { persisted: async () => false, persist: async () => false },
        configurable: true,
      });

      renderShell(<HomePage />);

      expect(await screen.findByText(PERSISTENCE_WARNING_TEXT)).toBeTruthy();
      cleanup();
      const { meta } = (await readRawDatabase(DATABASE_NAME)).stores;
      expect(meta).toEqual([
        {
          key: "storagePersistence",
          value: {
            persisted: false,
            supported: true,
            checkedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
          },
        },
      ]);
    });

    it("shows Granted and no warning on Settings when persistence is granted", async () => {
      Object.defineProperty(navigator, "storage", {
        value: { persisted: async () => true, persist: async () => true },
        configurable: true,
      });

      renderShell(<SettingsPage />);

      expect(await screen.findByText("Granted")).toBeTruthy();
      expect(screen.queryByText(PERSISTENCE_WARNING_TEXT)).toBeNull();
    });
  });

  describe("workout session expiry (workout-session criteria 19b and 19e)", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    async function seedSessionWithDoneSet(): Promise<string> {
      const db = new StorvaDatabase();
      try {
        const { session } = await seedPushDaySession(db);
        await db.workoutSessions.put(
          withEntry(session, 0, { sets: [loadSet(12, 8)] }),
        );
        return session.id;
      } finally {
        db.close();
      }
    }

    async function statusOf(sessionId: string): Promise<unknown> {
      const { workout_sessions } = (await readRawDatabase(DATABASE_NAME))
        .stores;
      return (
        workout_sessions.find(
          (record) => (record as { id: string }).id === sessionId,
        ) as { status?: string } | undefined
      )?.status;
    }

    it("expires a session from an earlier day at launch, on any screen", async () => {
      const sessionId = await seedSessionWithDoneSet();
      setDeviceClock(NEXT_DAY);

      renderShell(<SettingsPage />);

      await waitFor(async () =>
        expect(await statusOf(sessionId)).toBe("finished"),
      );
    });

    it("expires it when the app returns to the foreground on a later date, and the update banner then appears with no restart", async () => {
      const sessionId = await seedSessionWithDoneSet();
      setDeviceClock(SAME_DAY);
      renderShell();
      await screen.findByText("Screen content");
      deployUpdate();
      expect(await statusOf(sessionId)).toBe("in-progress");

      vi.setSystemTime(NEXT_DAY);
      Object.defineProperty(document, "visibilityState", {
        value: "visible",
        configurable: true,
      });
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });

      expect(await screen.findByText(UPDATE_BANNER_TEXT)).toBeTruthy();
      expect(await statusOf(sessionId)).toBe("finished");
    });
  });
});
