import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { historyPushDay } from "@/testing/historyFixtures";
import { resetNavigation, setSearchParams } from "@/testing/nextNavigation";
import { deleteRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import { addRawSessions, localTime } from "@/testing/sessionFixtures";
import {
  DELETE_FAILED_TEXT,
  DELETED_TEXT,
  EMPTY_TEXT,
  legDayZeroReps,
  NOT_FOUND_TEXT,
  ROW_DELETE,
  sessionKeys,
  writeSessionUnseen,
} from "@/testing/unreadableHistoryFixtures";
import HistoryList from "./HistoryList";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-session-records criterion 5: after a row delete, two windows.
const DATABASE_NAME = "storva-history-after-row-delete";
const databases = testDatabaseFactory(DATABASE_NAME);
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  resetNavigation();
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

const two = () => [legDayZeroReps({ id: 42 }), { id: 43, status: "finished" }];
const first = () => `${ROW_DELETE}, 1 of 2`;

async function renderWith(...records: Record<string, unknown>[]) {
  const db = databases.open();
  await addRawSessions(db, ...records);
  const user = userEvent.setup();
  render(withAppShell(<HistoryList />, { db }));
  await screen.findByRole("list");
  return { db, user };
}

const button = (name: string) => screen.getByRole("button", { name });
const inDialog = (name: string) =>
  within(screen.getByRole("dialog")).getByRole("button", { name });

/** The one `status` line, once it holds `text` and focus. */
async function focusedLine(text: string) {
  await waitFor(() => {
    const line = screen.getByRole("status");
    expect(line.textContent).toBe(text);
    expect(document.activeElement).toBe(line);
  });
  return screen.getByRole("status");
}

function elsewhere() {
  otherWindow ??= new StorvaDatabase({ name: DATABASE_NAME });
  return otherWindow.table("workout_sessions");
}

describe("after a row delete (criterion 5)", () => {
  it("removes the row and focuses the line, again for the next delete", async () => {
    const { db, user } = await renderWith(...two());

    await user.click(button(first()));
    await user.click(inDialog("Delete"));
    const line = await focusedLine(DELETED_TEXT);
    expect(await sessionKeys(db)).toEqual([43]);

    await user.tab();
    expect(document.activeElement).not.toBe(line);
    await user.click(await screen.findByRole("button", { name: ROW_DELETE }));
    await user.click(inDialog("Delete"));

    expect(await screen.findByText(EMPTY_TEXT)).toBeTruthy();
    const again = await focusedLine(DELETED_TEXT);
    expect(again.compareDocumentPosition(screen.getByText(EMPTY_TEXT))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it.each([
    ["deleted it, seen", () => elsewhere().delete(42)],
    [
      "set it to in-progress, seen",
      () => elsewhere().put(legDayZeroReps({ id: 42, status: "in-progress" })),
    ],
  ])("says it isn't in history when another window %s", async (_, change) => {
    const { db, user } = await renderWith(...two());
    await user.click(button(first()));

    await change();

    await focusedLine(NOT_FOUND_TEXT);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await sessionKeys(db)).toContain(43);
  });

  it.each<[string, (db: StorvaDatabase) => Promise<void>, unknown[]]>([
    [
      "deleted it, not seen",
      (db) =>
        deleteRawRecord(db.name, "workout_sessions", 42 as unknown as string),
      [43],
    ],
    [
      "set it to in-progress, not seen",
      (db) =>
        writeSessionUnseen(
          db,
          legDayZeroReps({ id: 42, status: "in-progress" }),
        ),
      [42, 43],
    ],
  ])(
    "says it isn't in history when another window %s",
    async (_, change, keys) => {
      const { db, user } = await renderWith(...two());
      await user.click(button(first()));
      await change(db);

      await user.click(inDialog("Delete"));

      await focusedLine(NOT_FOUND_TEXT);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await sessionKeys(db)).toEqual(keys);
    },
  );

  it("keeps the record on a failure, alerts in the row and logs one error", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user } = await renderWith(legDayZeroReps({ id: 424242 }));
    const deletes = spyOnStore("workout_sessions", "delete", () => true);
    await user.click(button(ROW_DELETE));

    await user.click(inDialog("Delete"));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(DELETE_FAILED_TEXT);
    expect(alert.closest("li")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(button(ROW_DELETE)),
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(deletes.failures).toBe(1);
    expect(await db.workoutSessions.count()).toBe(1);
    expect(error).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(String(error.mock.calls[0][0]));
    expect(logged.message).toBe("Deleting a history entry failed");
    expect(Object.keys(logged.context)).toEqual(["errorName"]);
    expect(String(error.mock.calls[0][0])).not.toMatch(/424242|Leg day/);
  });

  it("clears the alert when asked again and then deletes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { user } = await renderWith(legDayZeroReps({ id: 42 }));
    spyOnStore("workout_sessions", "delete", () => true);
    await user.click(button(ROW_DELETE));
    await user.click(inDialog("Delete"));
    await screen.findByRole("alert");
    vi.restoreAllMocks();

    await user.click(button(ROW_DELETE));
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(inDialog("Delete"));

    await focusedLine(DELETED_TEXT);
  });

  it("shows page 1 with the line focused when page 2 loses its only row", async () => {
    setSearchParams("page=2");
    const { user } = await renderWith(
      { id: 7, status: "finished" },
      ...Array.from({ length: 20 }, (_, day) => ({
        ...historyPushDay({ startedAt: localTime(2026, 0, day + 1) }).session,
      })),
    );
    expect(screen.getByText("Page 2 of 2")).toBeTruthy();

    await user.click(button(ROW_DELETE));
    await user.click(inDialog("Delete"));

    expect(
      await screen.findByText(
        "That page doesn't exist, so page 1, the last one, is shown.",
      ),
    ).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement?.textContent).toBe(DELETED_TEXT),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(20);
  });
});

/** Holds back the result of the next writes, which still commit. */
function holdWriteResults(db: StorvaDatabase) {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const transaction = db.transaction.bind(db) as (
    ...args: unknown[]
  ) => Promise<unknown>;
  vi.spyOn(db, "transaction").mockImplementation(((...args: unknown[]) => {
    const result = transaction(...args);
    return args[0] === "rw"
      ? result.then(async (value) => {
          await held;
          return value;
        })
      : result;
  }) as never);
  return () => release();
}

describe("a row that leaves before its own delete resolves (criterion 5)", () => {
  it("shows no line until the result, then says it was deleted", async () => {
    const { db, user } = await renderWith(...two());
    const release = holdWriteResults(db);
    await user.click(button(first()));

    await user.click(inDialog("Delete"));
    await screen.findByRole("button", { name: ROW_DELETE });
    // Lets whatever the row's removal set off run.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(screen.queryByRole("status")).toBeNull();
    release();
    await focusedLine(DELETED_TEXT);
  });
});

describe("after a row delete with a native modal dialog (criterion 5)", () => {
  const closeEvent = vi.fn();

  // Like a browser, `close()` fires its `close` event later, as its own task.
  beforeEach(() => {
    closeEvent.mockClear();
    Object.assign(HTMLDialogElement.prototype, {
      showModal(this: HTMLDialogElement) {
        this.setAttribute("open", "");
      },
      close(this: HTMLDialogElement) {
        this.removeAttribute("open");
        setTimeout(() => {
          this.dispatchEvent(new Event("close"));
          closeEvent();
        });
      },
    });
  });

  afterEach(() => {
    const prototype = HTMLDialogElement.prototype as Partial<
      Pick<HTMLDialogElement, "showModal" | "close">
    >;
    delete prototype.showModal;
    delete prototype.close;
  });

  it("keeps focus on the line once the dialog's close event fires", async () => {
    const { db, user } = await renderWith(...two());
    await user.click(button(first()));
    // Unseen, so the row and its button are still there when the dialog closes.
    await writeSessionUnseen(
      db,
      legDayZeroReps({ id: 42, status: "in-progress" }),
    );

    await user.click(inDialog("Delete"));
    await waitFor(() => expect(closeEvent).toHaveBeenCalled());

    expect(button(first())).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("status"));
  });
});
