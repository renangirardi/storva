import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { SESSION_EXPIRY_NOTICE_META_KEY } from "@/lib/db/getSessionExpiryNotice";
import { readExportReminderRecords } from "@/lib/db/readExportReminderRecords";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { StoragePersistenceState } from "@/lib/domain/storagePersistenceState";
import {
  PERSISTENCE_WARNING_TEXT,
  withAppShell,
} from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addFinished,
  daysFromNow,
  findReminderBox,
  laterButton,
  NOT_PERSISTED,
  NOW,
  PERSISTED,
  reminderBox,
  REMINDER_TEXT,
  reminderRead,
  setNow,
} from "@/testing/exportReminderScreen";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { seedPushDaySession } from "@/testing/sessionFixtures";
import HomePage from "./page";

vi.mock("@/lib/db/readExportReminderRecords", { spy: true });
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {} }),
}));

const databases = testDatabaseFactory("storva-home-export-reminder");

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(readExportReminderRecords).mockClear();
  await databases.dispose();
});

async function openWithFinished() {
  const db = databases.open();
  await addFinished(db);
  return db;
}

function renderHome(
  db: StorvaDatabase,
  storagePersistence: StoragePersistenceState = PERSISTED,
) {
  const user = userEvent.setup();
  const view = render(withAppShell(<HomePage />, { db, storagePersistence }));
  return { user, ...view };
}

const findHeading = (name: string) =>
  screen.findByRole("heading", { level: 2, name });

const follows = (first: Node, second: Node) =>
  Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

describe("Home export reminder: the box (criterion 3)", () => {
  it("shows exactly the text, link and button in one status, before the expiry notice", async () => {
    const db = await openWithFinished();
    await db.meta.put({
      key: SESSION_EXPIRY_NOTICE_META_KEY,
      value: {
        outcome: "discarded",
        workoutName: "Legs",
        startedAt: daysFromNow(-2).toISOString(),
      },
    });
    renderHome(db);

    const box = await findReminderBox();
    const ok = await screen.findByRole("button", { name: "OK" });
    // `Start a workout` shows a status of its own while it loads.
    await waitFor(() => expect(screen.getAllByRole("status")).toHaveLength(2));

    expect(box.textContent).toBe(`${REMINDER_TEXT}Go to BackupLater`);
    const links = within(box).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/settings#backup",
    ]);
    expect(links[0].textContent).toBe("Go to Backup");
    expect(within(box).getAllByRole("button")).toEqual([laterButton()]);
    expect(box.querySelector("svg")).toBeNull();
    expect(screen.getAllByText(REMINDER_TEXT)).toHaveLength(1);
    expect(follows(box, ok.closest("[role='status']")!)).toBe(true);
  });

  it("shows under the unchanged storage warning when storage is not persistent", async () => {
    renderHome(await openWithFinished(), NOT_PERSISTED);

    const box = await findReminderBox();
    const [warning, reminder] = screen.getAllByRole("status");

    expect(warning.textContent).toBe(`${PERSISTENCE_WARNING_TEXT}Go to Backup`);
    expect(within(warning).queryByRole("button")).toBeNull();
    expect(reminder).toBe(box);
  });

  it("shows together with Resume while a workout is in progress", async () => {
    const db = databases.open();
    setNow();
    await seedPushDaySession(db, NOW);
    await addFinished(db);
    renderHome(db);

    expect(await findReminderBox()).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Resume" })).toBeTruthy();
  });

  it("shows nothing with no finished workout", async () => {
    renderHome(databases.open());

    await reminderRead(readExportReminderRecords);

    expect(reminderBox()).toBeNull();
  });
});

describe("Home export reminder: Later (criterion 4)", () => {
  it("stores the time of the tap, removes the box and focuses the first h2", async () => {
    setNow();
    const db = await openWithFinished();
    const { user } = renderHome(db);
    await findReminderBox();
    const heading = await findHeading("Start a workout");
    const tappedAt = daysFromNow(0.5);
    vi.setSystemTime(tappedAt);

    await user.click(laterButton());

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect((await db.meta.get("exportReminderDismissedAt"))?.value).toBe(
      tappedAt.toISOString(),
    );
    expect(document.activeElement).toBe(heading);
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toBe(heading);
  });

  it("focuses Workout in progress when that is the first h2", async () => {
    setNow();
    const db = databases.open();
    await seedPushDaySession(db, NOW);
    await addFinished(db);
    const { user } = renderHome(db);
    await findReminderBox();
    const heading = await findHeading("Workout in progress");

    await user.click(laterButton());

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(document.activeElement).toBe(heading);
  });

  it("stays away after reopening Home, until 3 days have passed", async () => {
    setNow();
    const db = await openWithFinished();
    const first = renderHome(db);
    await findReminderBox();
    await first.user.click(laterButton());
    await waitFor(() => expect(reminderBox()).toBeNull());
    first.unmount();

    vi.setSystemTime(new Date(daysFromNow(3).getTime() - 1));
    vi.mocked(readExportReminderRecords).mockClear();
    const early = renderHome(db);
    await reminderRead(readExportReminderRecords);
    expect(reminderBox()).toBeNull();
    early.unmount();

    vi.setSystemTime(daysFromNow(3));
    renderHome(db);

    expect(await findReminderBox()).toBeTruthy();
  });

  it("keeps the box and focus, logs one error, and works on a second tap when saving fails", async () => {
    const db = await openWithFinished();
    const { user } = renderHome(db);
    const box = await findReminderBox();
    await findHeading("Start a workout");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let failing = true;
    const put = spyOnStore("meta", "put", () => failing);

    await user.click(laterButton());

    await waitFor(() => expect(consoleError).toHaveBeenCalledTimes(1));
    expect(put.failures).toBe(1);
    expect(JSON.parse(String(consoleError.mock.calls[0][0]))).toMatchObject({
      level: "error",
      message: "Putting off the export reminder failed",
      context: { errorName: expect.stringMatching(/\S/) },
    });
    expect(reminderBox()).toBe(box);
    expect(document.activeElement).toBe(laterButton());

    failing = false;
    await user.click(laterButton());

    await waitFor(() => expect(reminderBox()).toBeNull());
    expect(await db.meta.get("exportReminderDismissedAt")).toBeTruthy();
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});

describe("Home export reminder: quality (criterion 6)", () => {
  it.each([
    ["without", PERSISTED],
    ["with", NOT_PERSISTED],
  ])(
    "has no accessibility violations %s the storage warning",
    async (_name, storage) => {
      const { container } = renderHome(await openWithFinished(), storage);
      await findReminderBox();
      await findHeading("Start a workout");

      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("shows no reminder when its read fails, and the session area and navigation still work", async () => {
    const db = databases.open();
    await seedPushDaySession(db, NOW);
    await addFinished(db);
    setNow();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let reads = 0;
    spyOnStore("meta", "get", (key) => {
      const fails = key === ("exportReminderDismissedAt" as never);
      reads += fails ? 1 : 0;
      return fails;
    });

    renderHome(db);

    expect(await screen.findByRole("link", { name: "Resume" })).toBeTruthy();
    await waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(reads).toBeGreaterThan(0);
    expect(reminderBox()).toBeNull();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getAllByRole("link")).toHaveLength(5);
  });
});
