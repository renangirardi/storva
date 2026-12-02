import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import HomePage from "@/app/page";
import SessionPage from "@/app/session/page";
import { expireWorkoutSession } from "@/lib/db/expireWorkoutSession";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  deleteRawRecord,
  putRawRecord,
  readRawDatabase,
} from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  loadSet,
  NEXT_DAY,
  SAME_DAY,
  seedPushDay,
  seedPushDaySession,
  setDeviceClock,
  STARTED_AT,
  unreadableRecord,
  withEntry,
} from "@/testing/sessionFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Scope item 9a through the two screens that show it, against a real database.
const DATABASE_NAME = "storva-unreadable-sections-test";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

const EXPLANATION =
  "storva can't read this workout in progress, so it can't be resumed or finished. Nothing has been deleted. To start another workout, discard it first.";
const CONFIRMATION =
  "Discard this workout that can't be read? Its data will be lost and can't be recovered. Exercise defaults stay as they are.";
const START_REFUSED =
  "Another workout in progress can't be read. Discard it above before starting this one.";
const DISCARD_NAME = "Discard workout that can't be read";
const SECTION_NAME = "Workout in progress that can't be read";

const SCREENS = [
  ["Home", <HomePage key="home" />],
  ["/session", <SessionPage key="session" />],
] as const;

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetNavigation();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function storedSessions(): Promise<Record<string, unknown>[]> {
  const { stores } = await readRawDatabase(DATABASE_NAME);
  return stores.workout_sessions as Record<string, unknown>[];
}

function show(
  ui: (typeof SCREENS)[number][1],
  db: StorvaDatabase,
): ReturnType<typeof render> {
  return render(withAppShell(ui, { db }));
}

async function seededUnreadable(extra: Record<string, unknown> = {}) {
  const db = databases.open();
  const seeded = await seedPushDay(db);
  const record = unreadableRecord(extra);
  await addRawSessions(db, record);
  return { db, record, ...seeded };
}

function discardButton(name = DISCARD_NAME): Promise<HTMLElement> {
  return screen.findByRole("button", { name });
}

async function openDiscard(
  user: ReturnType<typeof userEvent.setup>,
  name = DISCARD_NAME,
) {
  await user.click(await discardButton(name));
  return screen.findByRole("dialog");
}

describe("one unreadable record (criterion 24a)", () => {
  it("is explained on Home, above Start a workout, with no Resume", async () => {
    const { db, record } = await seededUnreadable();

    show(<HomePage />, db);

    const section = await screen.findByRole("region", { name: SECTION_NAME });
    expect(within(section).getByRole("alert").textContent).toBe(EXPLANATION);
    const button = within(section).getByRole("button", { name: DISCARD_NAME });
    expect(button.textContent).toBe("Discard workout");
    await screen.findByRole("button", { name: "Start, Push day" });
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Workout in progress", "Start a workout"]);
    expect(screen.queryByRole("link", { name: "Resume" })).toBeNull();
    expect(screen.queryByText(/Couldn't load/)).toBeNull();
    expect(await storedSessions()).toEqual([record]);
  });

  it("is explained on /session with a Home link, in place of No workout in progress.", async () => {
    const { db, record } = await seededUnreadable();

    show(<SessionPage />, db);

    const section = await screen.findByRole("region", { name: SECTION_NAME });
    expect(within(section).getByRole("alert").textContent).toBe(EXPLANATION);
    for (const link of screen.getAllByRole("link", { name: "Home" })) {
      expect(link.getAttribute("href")).toBe("/");
    }
    // ScreenNav's and the one below the sections.
    expect(screen.getAllByRole("link", { name: "Home" })).toHaveLength(2);
    expect(screen.queryByText("No workout in progress.")).toBeNull();
    expect(screen.queryByText(/Couldn't load/)).toBeNull();
    expect(await storedSessions()).toEqual([record]);
  });
});

describe.each(SCREENS)("a failed read on %s (criterion 24b)", (label, ui) => {
  it("shows Couldn't load and offers no discard", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, record } = await seededUnreadable();
    const openCursor = vi
      .spyOn(IDBObjectStore.prototype, "openCursor")
      .mockImplementation(() => {
        throw new DOMException("Read failed", "UnknownError");
      });

    show(ui, db);

    expect(
      await screen.findByText(
        label === "Home"
          ? "Couldn't load the workout in progress. Reload storva to try again."
          : "Couldn't load the workout. Reload storva to try again.",
      ),
    ).toBeTruthy();
    expect(openCursor).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Discard/ })).toBeNull();
    expect(screen.queryByText(EXPLANATION)).toBeNull();
    vi.restoreAllMocks();
    expect(await storedSessions()).toEqual([record]);
  });
});

describe("discarding (criterion 24c)", () => {
  it("asks first, with the exact text and focus on Cancel", async () => {
    const { db } = await seededUnreadable();
    const user = userEvent.setup();
    show(<HomePage />, db);

    const dialog = await openDiscard(user);

    expect(within(dialog).getByText(CONFIRMATION)).toBeTruthy();
    expect(
      within(dialog)
        .getAllByRole("button")
        .map((b) => b.textContent)
        .sort(),
    ).toEqual(["Cancel", "Discard"]);
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );
  });

  it("changes nothing on Cancel and returns focus", async () => {
    const { db } = await seededUnreadable();
    const before = await readRawDatabase(DATABASE_NAME);
    const user = userEvent.setup();
    show(<HomePage />, db);
    await openDiscard(user);

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(await discardButton());
    expect(await readRawDatabase(DATABASE_NAME)).toEqual(before);
  });

  it("removes only that record from Home, and Start then works", async () => {
    const { db, bench, running, workout } = await seededUnreadable();
    const finished = unreadableRecord({ status: "finished" });
    await addRawSessions(db, finished);
    await db.meta.put({ key: "lastExportAt", value: "x" });
    const user = userEvent.setup();
    show(<HomePage />, db);
    await openDiscard(user);

    await user.click(screen.getByRole("button", { name: "Discard" }));

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: SECTION_NAME })).toBeNull(),
    );
    const { stores } = await readRawDatabase(DATABASE_NAME);
    expect(stores).toMatchObject({
      workout_sessions: [finished],
      exercises: [bench, running],
      workouts: [workout],
      meta: [{ key: "lastExportAt", value: "x" }],
    });
    expect(stores.meta).toHaveLength(1);

    await user.click(
      await screen.findByRole("button", { name: "Start, Push day" }),
    );
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
  });

  it("opens Home after a discard on /session", async () => {
    const { db } = await seededUnreadable();
    const user = userEvent.setup();
    show(<SessionPage />, db);
    await openDiscard(user);

    await user.click(screen.getByRole("button", { name: "Discard" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/"));
    expect(await storedSessions()).toEqual([]);
  });

  it("deletes and leaves once for a double tap on Discard", async () => {
    const { db } = await seededUnreadable();
    const user = userEvent.setup();
    show(<SessionPage />, db);
    await openDiscard(user);
    const deletes = vi.spyOn(IDBObjectStore.prototype, "delete");
    const confirm = screen.getByRole("button", { name: "Discard" });

    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(routerPush).toHaveBeenCalled());
    expect(routerPush).toHaveBeenCalledTimes(1);
    expect(deletes).toHaveBeenCalledTimes(1);
  });
});

describe.each(SCREENS)(
  "a discard that no longer applies on %s (criterion 24d)",
  (_label, ui) => {
    // Raw writes: changed elsewhere and not yet seen by this window.
    it.each<[string, (record: Record<string, unknown>) => Promise<unknown>]>([
      [
        "gone",
        (record) =>
          deleteRawRecord(
            DATABASE_NAME,
            "workout_sessions",
            record.id as string,
          ),
      ],
      [
        "finished",
        (record) =>
          putRawRecord(DATABASE_NAME, "workout_sessions", {
            ...record,
            status: "finished",
          }),
      ],
    ])("deletes nothing when the record is %s", async (_case, change) => {
      const { db, record } = await seededUnreadable();
      const user = userEvent.setup();
      show(ui, db);
      await openDiscard(user);
      await change(record);
      const before = await storedSessions();

      await user.click(screen.getByRole("button", { name: "Discard" }));

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(await storedSessions()).toEqual(before);
      expect(routerPush).not.toHaveBeenCalled();
      expect(screen.queryByText(/Couldn't discard/)).toBeNull();
    });

    it("keeps a record that has become readable", async () => {
      const db = databases.open();
      const { session } = await seedPushDaySession(db);
      await db.workoutSessions.clear();
      await addRawSessions(db, unreadableRecord({ id: session.id }));
      const user = userEvent.setup();
      show(ui, db);
      await openDiscard(user);
      await putRawRecord(DATABASE_NAME, "workout_sessions", { ...session });

      await user.click(screen.getByRole("button", { name: "Discard" }));

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(await storedSessions()).toEqual([session]);
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("keeps the record and says so when the delete fails", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const { db, record } = await seededUnreadable();
      const user = userEvent.setup();
      show(ui, db);
      await openDiscard(user);
      vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementationOnce(
        () => {
          throw new DOMException("Disk failure", "UnknownError");
        },
      );

      await user.click(screen.getByRole("button", { name: "Discard" }));

      expect(
        (
          await screen.findByText("Couldn't discard the workout. Try again.")
        ).getAttribute("role"),
      ).toBe("alert");
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(await storedSessions()).toEqual([record]);
      expect(routerPush).not.toHaveBeenCalled();

      // Trying again works.
      await openDiscard(user);
      await user.click(screen.getByRole("button", { name: "Discard" }));
      await waitFor(async () => expect(await storedSessions()).toEqual([]));
    });

    it("drops the section when another window discards the record", async () => {
      const { db, record } = await seededUnreadable();
      show(ui, db);
      await screen.findByRole("region", { name: SECTION_NAME });
      otherWindow = new StorvaDatabase({ name: DATABASE_NAME });

      await otherWindow.workoutSessions.delete(record.id as string);

      await waitFor(() =>
        expect(screen.queryByRole("region", { name: SECTION_NAME })).toBeNull(),
      );
      expect(routerPush).not.toHaveBeenCalled();
    });
  },
);

describe("starting (criterion 24e)", () => {
  it("is refused on the row, creates nothing and logs no failure", async () => {
    const consoleError = vi.spyOn(console, "error");
    const { db, record } = await seededUnreadable();
    const user = userEvent.setup();
    show(<HomePage />, db);
    const start = await screen.findByRole("button", {
      name: "Start, Push day",
    });

    await user.click(start);

    const message = await within(start.closest("li")!).findByRole("alert");
    expect(message.textContent).toBe(START_REFUSED);
    expect(await storedSessions()).toEqual([record]);
    expect(routerPush).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("drops the refusal once the record is discarded", async () => {
    const { db } = await seededUnreadable();
    const user = userEvent.setup();
    show(<HomePage />, db);
    await user.click(
      await screen.findByRole("button", { name: "Start, Push day" }),
    );
    await screen.findByText(START_REFUSED);

    await openDiscard(user);
    await user.click(screen.getByRole("button", { name: "Discard" }));

    await waitFor(() => expect(screen.queryByText(START_REFUSED)).toBeNull());
    expect(
      screen.getByRole("button", { name: "Start, Push day" }),
    ).toBeTruthy();
  });

  it("keeps the refusal while another unreadable record is left", async () => {
    const { db } = await seededUnreadable({ id: "a" });
    await addRawSessions(db, unreadableRecord({ id: "b" }));
    const user = userEvent.setup();
    show(<HomePage />, db);
    await user.click(
      await screen.findByRole("button", { name: "Start, Push day" }),
    );
    await screen.findByText(START_REFUSED);

    await openDiscard(user, `${DISCARD_NAME}, 1 of 2`);
    await user.click(screen.getByRole("button", { name: "Discard" }));

    await discardButton();
    expect(screen.getByText(START_REFUSED)).toBeTruthy();
  });
});

describe("expiry and logging (criterion 24f)", () => {
  it("logs one warn with no stored values across three checks, Home and /session", async () => {
    const consoleError = vi.spyOn(console, "error");
    const { db, record } = await seededUnreadable({
      id: "SECRET-ID",
      workoutName: "SECRET-NAME",
      startedAt: STARTED_AT.toISOString(),
      exercises: ["SECRET-EXERCISE"],
    });
    setDeviceClock(NEXT_DAY);

    for (let check = 0; check < 3; check += 1) {
      expect(await expireWorkoutSession(db, NEXT_DAY)).toEqual({
        status: "not-expired",
      });
    }
    for (const [, ui] of SCREENS) {
      const { unmount } = show(ui, db);
      await screen.findByText(EXPLANATION);
      unmount();
    }

    expect(console.warn).toHaveBeenCalledTimes(1);
    const line = String(vi.mocked(console.warn).mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({
      level: "warn",
      message: "Workout in progress can't be read",
    });
    expect(line).not.toContain("SECRET");
    expect(consoleError).not.toHaveBeenCalled();
    expect(await storedSessions()).toEqual([record]);
    expect(await db.meta.count()).toBe(0);
  });
});

// Fixture ids start with 0; "!" sorts before them all and "~" after.
describe.each(["!", "~"])(
  "beside a readable session, with id %s (criterion 24g)",
  (id) => {
    async function seededBoth() {
      const db = databases.open();
      const seeded = await seedPushDaySession(db);
      const session = withEntry(seeded.session, 0, { sets: [loadSet(12, 8)] });
      await db.workoutSessions.put(session);
      const record = unreadableRecord({ id, workoutName: "Legs" });
      await addRawSessions(db, record);
      return { db, ...seeded, session, record };
    }

    async function storedUnreadable() {
      return (await storedSessions()).find((stored) => stored.id === id);
    }

    it("shows both on Home, with Resume for the readable one", async () => {
      const { db } = await seededBoth();

      show(<HomePage />, db);

      const readable = await screen.findByRole("region", {
        name: "Workout in progress",
      });
      expect(within(readable).getByText("Push day")).toBeTruthy();
      expect(
        within(readable)
          .getByRole("link", { name: "Resume" })
          .getAttribute("href"),
      ).toBe("/session");
      const unreadable = screen.getByRole("region", { name: SECTION_NAME });
      expect(within(unreadable).getByText("Legs")).toBeTruthy();
      expect(
        unreadable.compareDocumentPosition(readable) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        screen.queryByRole("region", { name: "Start a workout" }),
      ).toBeNull();
    });

    it("shows only the readable one on /session, and finishing it leaves the other", async () => {
      const { db, session, bench, record } = await seededBoth();
      const user = userEvent.setup();
      show(<SessionPage />, db);

      await user.click(
        await screen.findByRole("button", { name: "Finish workout" }),
      );
      expect(screen.queryByText(EXPLANATION)).toBeNull();
      await screen.findByRole("dialog");
      await user.click(screen.getByRole("button", { name: "Finish" }));

      expect(await screen.findByText("Workout saved.")).toBeTruthy();
      expect(screen.queryByText(EXPLANATION)).toBeNull();
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      );
      expect((await db.exercises.get(bench.id))?.measurement).toMatchObject({
        defaultLoadKg: 12,
      });
      expect(await storedUnreadable()).toEqual(record);
    });

    it("leaves the unreadable one when the readable one is discarded", async () => {
      const { db, record } = await seededBoth();
      const user = userEvent.setup();
      show(<HomePage />, db);

      await user.click(
        await screen.findByRole("button", { name: "Discard workout" }),
      );
      await user.click(await screen.findByRole("button", { name: "Discard" }));

      await screen.findByRole("region", { name: "Start a workout" });
      expect(await storedSessions()).toEqual([record]);
    });

    it("leaves the readable one when the unreadable one is discarded", async () => {
      const { db, session } = await seededBoth();
      const user = userEvent.setup();
      show(<HomePage />, db);
      await openDiscard(user);

      await user.click(screen.getByRole("button", { name: "Discard" }));

      await waitFor(() =>
        expect(screen.queryByRole("region", { name: SECTION_NAME })).toBeNull(),
      );
      expect(await storedSessions()).toEqual([session]);
      expect(screen.getByRole("link", { name: "Resume" })).toBeTruthy();
    });

    it("leaves the unreadable one when the readable one expires", async () => {
      const { db, session, record } = await seededBoth();

      const result = await expireWorkoutSession(db, NEXT_DAY);

      expect(result).toMatchObject({
        status: "expired",
        notice: { workoutName: "Push day" },
      });
      expect((await db.workoutSessions.get(session.id))?.status).toBe(
        "finished",
      );
      expect(await storedUnreadable()).toEqual(record);
    });

    it("keeps the expiry notice above the section on /session", async () => {
      const { db } = await seededBoth();
      setDeviceClock(NEXT_DAY);

      show(<SessionPage />, db);

      const section = await screen.findByRole("region", { name: SECTION_NAME });
      const notice = await screen.findByText(/was finished automatically/);
      expect(
        notice.compareDocumentPosition(section) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  },
);

describe("two unreadable records (criteria 24h and 24j)", () => {
  it("shows one named section each, in key order", async () => {
    const { db } = await seededUnreadable({ id: "b", workoutName: "Second" });
    await addRawSessions(
      db,
      unreadableRecord({ id: "a", workoutName: "First" }),
    );

    show(<HomePage />, db);

    await discardButton(`${DISCARD_NAME}, 1 of 2`);
    expect(
      screen
        .getAllByRole("button", { name: /^Discard workout/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual([`${DISCARD_NAME}, 1 of 2`, `${DISCARD_NAME}, 2 of 2`]);
    const first = screen.getByRole("region", {
      name: `${SECTION_NAME}, 1 of 2`,
    });
    const second = screen.getByRole("region", {
      name: `${SECTION_NAME}, 2 of 2`,
    });
    expect(within(first).getByText("First")).toBeTruthy();
    expect(within(second).getByText("Second")).toBeTruthy();
  });

  it.each<[string, unknown]>([
    ["1 of 2", "5"],
    ["2 of 2", 5],
  ])(
    "discards only its own record, telling id 5 from id '5': %s",
    async (position, keptId) => {
      // React reports two sections sharing a key through console.error.
      const consoleError = vi.spyOn(console, "error");
      const { db } = await seededUnreadable({ id: "5" });
      await addRawSessions(db, unreadableRecord({ id: 5 }));
      const user = userEvent.setup();
      show(<HomePage />, db);
      await openDiscard(user, `${DISCARD_NAME}, ${position}`);

      // Numbers sort before strings, so 1 of 2 is the number.
      await user.click(screen.getByRole("button", { name: "Discard" }));

      // The one left loses its position.
      await discardButton();
      expect((await storedSessions()).map(({ id }) => id)).toEqual([keptId]);
      expect(consoleError).not.toHaveBeenCalled();
    },
  );

  it("discards a record whose id is an empty string", async () => {
    const { db } = await seededUnreadable({ id: "" });
    const user = userEvent.setup();
    show(<HomePage />, db);
    await openDiscard(user);

    await user.click(screen.getByRole("button", { name: "Discard" }));

    await waitFor(async () => expect(await storedSessions()).toEqual([]));
  });
});

describe("safe details (criterion 24i)", () => {
  it.each(SCREENS)(
    "shows a usable name and start time as plain text on %s",
    async (_label, ui) => {
      const { db } = await seededUnreadable({
        workoutName: "<b>Legs</b>",
        startedAt: STARTED_AT.toISOString(),
      });

      show(ui, db);

      const section = await screen.findByRole("region", { name: SECTION_NAME });
      expect(within(section).getByText("<b>Legs</b>")).toBeTruthy();
      expect(section.querySelector("b")).toBeNull();
      expect(
        within(section).getByText("Started 30 Nov 2026, 18:05"),
      ).toBeTruthy();
    },
  );

  it.each<[string, Record<string, unknown>]>([
    ["missing", {}],
    ["not strings", { workoutName: 5, startedAt: {} }],
    ["empty", { workoutName: "", startedAt: "" }],
    ["too long or invalid", { workoutName: "a".repeat(61), startedAt: "x" }],
  ])("shows only the fixed text when they are %s", async (_label, extra) => {
    const { db } = await seededUnreadable({ ...extra, note: "private" });

    show(<HomePage />, db);

    const section = await screen.findByRole("region", { name: SECTION_NAME });
    expect(Array.from(section.children).map((c) => c.textContent)).toEqual([
      "Workout in progress",
      EXPLANATION,
      expect.stringContaining("Discard workout"),
    ]);
  });
});

describe("accessibility (criterion 24l)", () => {
  it.each(SCREENS)(
    "has no detectable violations on %s with two records",
    async (_label, ui) => {
      const { db } = await seededUnreadable({
        id: "a",
        workoutName: "Legs",
        startedAt: STARTED_AT.toISOString(),
      });
      await addRawSessions(db, unreadableRecord({ id: "b" }));

      const { container } = show(ui, db);
      await discardButton(`${DISCARD_NAME}, 2 of 2`);

      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("has no detectable violations beside a readable session", async () => {
    const db = databases.open();
    await seedPushDaySession(db);
    await addRawSessions(db, unreadableRecord());

    const { container } = show(<HomePage />, db);
    await discardButton();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable violations with the dialog open, or with a failure shown", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = await seededUnreadable();
    const user = userEvent.setup();
    const { container } = show(<HomePage />, db);
    await openDiscard(user);
    expect(await axe(container)).toHaveNoViolations();
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementationOnce(() => {
      throw new DOMException("Disk failure", "UnknownError");
    });

    await user.click(screen.getByRole("button", { name: "Discard" }));
    await screen.findByText("Couldn't discard the workout. Try again.");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("gives every discard button a name that starts with its visible label (WCAG 2.5.3)", async () => {
    const { db } = await seededUnreadable({ id: "a" });
    await addRawSessions(db, unreadableRecord({ id: "b" }));
    show(<HomePage />, db);

    const button = await discardButton(`${DISCARD_NAME}, 1 of 2`);

    expect(button.textContent).toBe("Discard workout");
    expect(button.getAttribute("aria-label")).toMatch(/^Discard workout/);
  });
});
