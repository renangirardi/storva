import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Dexie from "dexie";
import { forceCloseDatabase } from "fake-indexeddb";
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
import HistoryPage from "@/app/history/page";
import HomePage from "@/app/page";
import { DATABASE_NAME, StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  appLog,
  CLOSED_LOG,
  CLOSED_TEXT,
  closeByBrowser,
  DatabaseProbe,
  probedDatabase,
} from "@/testing/browserClose";
import {
  FakeServiceWorker,
  FakeServiceWorkerContainer,
} from "@/testing/fakeServiceWorker";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  databaseExists,
  deleteRawDatabase,
  NEWER_NATIVE_VERSION,
  NEWER_SCHEMA_STORES,
  upgradeRawDatabase,
} from "@/testing/rawIndexedDb";
import {
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import AppShell from "./AppShell";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// database-close-handling, criteria 2, 3 and 6, against a real database.

const UPDATE_BANNER_TEXT = "A new version of storva is ready.";
const serviceWorker = new FakeServiceWorkerContainer({
  controller: new FakeServiceWorker("v1"),
});
const reload = vi.fn();
let error: ReturnType<typeof vi.spyOn>;

beforeAll(() => {
  Object.defineProperty(navigator, "serviceWorker", {
    value: serviceWorker.asContainer(),
    configurable: true,
  });
});

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.stubGlobal("location", { reload });
  error = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  act(() => {
    serviceWorker.registration.waiting = null;
    serviceWorker.registration.dispatchEvent(new Event("updatefound"));
  });
  reload.mockReset();
  resetNavigation();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (document as { visibilityState?: unknown }).visibilityState;
  await deleteRawDatabase(DATABASE_NAME);
});

async function seed(
  action: (db: StorvaDatabase) => Promise<unknown>,
): Promise<void> {
  const db = new StorvaDatabase();
  try {
    await action(db);
  } finally {
    db.close();
  }
}

const shell = (page: ReactNode) => (
  <AppShell>
    <DatabaseProbe />
    {page}
  </AppShell>
);

const seedHome = () => seed(seedPushDay);
const seedHistory = () =>
  seed(async (db) => {
    await db.workoutSessions.add(historyPushDay().session);
  });

/** The screen with its stored data on it, past every `Loading...`. */
async function shown(page: ReactNode) {
  const view = render(shell(page));
  await screen.findAllByText(/Push day/);
  await waitFor(() => expect(screen.queryByText("Loading...")).toBeNull());
  return view;
}

const buttonNames = () =>
  screen.queryAllByRole("button").map((button) => button.textContent);
const closeLines = () =>
  appLog(error).filter((line) => line.message === CLOSED_LOG);

function deployUpdate(): FakeServiceWorker {
  let worker: FakeServiceWorker | undefined;
  act(() => {
    worker = serviceWorker.deployUpdate("v2");
  });
  return worker!;
}

describe("criterion 2: the blocked screen", () => {
  it.each([
    ["Home", seedHome, <HomePage key="home" />],
    ["/history", seedHistory, <HistoryPage key="history" />],
  ])(
    "replaces %s with one alert holding the message and one Reload button",
    async (_, prepare, page) => {
      await prepare();
      await shown(page);

      await closeByBrowser();

      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expect(screen.getByRole("alert").textContent).toBe(CLOSED_TEXT);
      expect(buttonNames()).toEqual(["Reload"]);
      expect(screen.queryByText(/Push day/)).toBeNull();
      expect(screen.queryByText("Loading...")).toBeNull();
    },
  );

  it("reloads once when Reload is tapped, and never by itself", async () => {
    await seedHome();
    await shown(<HomePage />);
    const db = probedDatabase();
    await closeByBrowser();
    act(() => {
      fireEvent(document, new Event("visibilitychange"));
    });
    expect(reload).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Reload" }));

    expect(reload).toHaveBeenCalledTimes(1);
    expect(db.isOpen()).toBe(false);
  });

  it("is still blocked, with nothing recreated, when an app in the background comes back", async () => {
    let visibility = "hidden";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    await seedHome();
    await shown(<HomePage />);

    await closeByBrowser();
    await deleteRawDatabase(DATABASE_NAME);
    visibility = "visible";
    await act(async () => {
      fireEvent(document, new Event("visibilitychange"));
    });

    expect(screen.getByRole("alert").textContent).toBe(CLOSED_TEXT);
    expect(await databaseExists(DATABASE_NAME)).toBe(false);
  });
});

describe("criterion 3: storva's own closes", () => {
  function expectNotTreatedAsBrowserClose() {
    expect(screen.queryByText(CLOSED_TEXT)).toBeNull();
    expect(closeLines()).toEqual([]);
  }

  it("says and logs nothing on unmount, even if a late close event arrives", async () => {
    await seedHome();
    const view = await shown(<HomePage />);
    const connection = probedDatabase().backendDB();

    view.unmount();
    await act(async () => {
      forceCloseDatabase(connection as never);
    });

    expect(closeLines()).toEqual([]);
  });

  it.each([
    [
      "upgrading",
      () => upgradeRawDatabase(DATABASE_NAME, NEWER_NATIVE_VERSION),
    ],
    ["deleting", () => deleteRawDatabase(DATABASE_NAME)],
  ])(
    "keeps the updated-elsewhere screen for another window %s the database",
    async (_, otherWindow) => {
      await seedHome();
      await shown(<HomePage />);

      await act(otherWindow);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "storva was updated in another window. Reload to continue.",
      );
      expectNotTreatedAsBrowserClose();
    },
  );

  it("keeps the newer-version screen, also after Check again", async () => {
    await upgradeRawDatabase(
      DATABASE_NAME,
      NEWER_NATIVE_VERSION,
      NEWER_SCHEMA_STORES,
    );
    render(shell(<HomePage />));
    await screen.findByRole("button", { name: "Check again" });

    await userEvent.click(screen.getByRole("button", { name: "Check again" }));

    await screen.findByRole("button", { name: "Check again" });
    expectNotTreatedAsBrowserClose();
  });

  it("keeps the failed screen for a failed open", async () => {
    vi.spyOn(Dexie.prototype, "open").mockRejectedValue(
      new DOMException("Disk full", "QuotaExceededError"),
    );

    render(shell(<HomePage />));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "storva can't open its storage on this device.",
    );
    expectNotTreatedAsBrowserClose();
  });
});

describe("criterion 6: around the blocked screen", () => {
  it("shows the banner for a waiting update despite a workout in progress, and activates it", async () => {
    await seed(seedPushDaySession);
    await shown(<HomePage />);
    const waiting = deployUpdate();
    await act(async () => {});
    expect(screen.queryByText(UPDATE_BANNER_TEXT)).toBeNull();

    await closeByBrowser();

    expect(await screen.findByText(UPDATE_BANNER_TEXT)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(CLOSED_TEXT);
    const reloads = screen.getAllByRole("button", { name: "Reload" });
    expect(reloads).toHaveLength(2);
    await userEvent.click(reloads[1]);
    await waitFor(() =>
      expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith({
        type: "SKIP_WAITING",
      }),
    );
  });

  it("keeps the banner hidden under the blocked screen after Later", async () => {
    await seedHome();
    await shown(<HomePage />);
    deployUpdate();
    await userEvent.click(await screen.findByRole("button", { name: "Later" }));

    await closeByBrowser();

    expect(screen.getByRole("alert").textContent).toBe(CLOSED_TEXT);
    expect(screen.queryByText(UPDATE_BANNER_TEXT)).toBeNull();
  });

  it("puts Reload first in the Tab order, ahead of the banner, and Enter activates it", async () => {
    await seedHome();
    await shown(<HomePage />);
    deployUpdate();
    await screen.findByText(UPDATE_BANNER_TEXT);
    await closeByBrowser();
    const user = userEvent.setup();

    await user.tab();

    expect(document.activeElement).toBe(
      screen.getAllByRole("button", { name: "Reload" })[0],
    );
    await user.keyboard("{Enter}");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("logs one error line with an empty context", async () => {
    await seedHome();
    await shown(<HomePage />);

    await closeByBrowser();

    expect(closeLines()).toHaveLength(1);
    expect(closeLines()[0]).toMatchObject({ level: "error", context: {} });
  });

  it("has no detectable accessibility violations in the shell", async () => {
    await seedHome();
    const { container } = await shown(<HomePage />);

    await closeByBrowser();

    expect(await axe(container)).toHaveNoViolations();
  });
});
