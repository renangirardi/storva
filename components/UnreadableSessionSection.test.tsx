import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IndexableType } from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { readRawDatabase, spyOnStore } from "@/testing/rawIndexedDb";
import {
  addRawSessions,
  STARTED_AT,
  unreadableRecord,
} from "@/testing/sessionFixtures";
import UnreadableSessionSection from "./UnreadableSessionSection";

const DATABASE_NAME = "storva-unreadable-section-test";
const STORE = "workout_sessions";
const databases = testDatabaseFactory(DATABASE_NAME);

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderSection({
  id = "a",
  position = 1,
  count = 1,
  details = {},
}: {
  id?: unknown;
  position?: number;
  count?: number;
  details?: { workoutName?: string; startedAt?: string };
} = {}) {
  const db = databases.open();
  await addRawSessions(
    db,
    unreadableRecord({ id }),
    unreadableRecord({ id: "kept" }),
  );
  const onDiscarded = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <UnreadableSessionSection
      db={db}
      session={{ key: id as IndexableType, ...details }}
      position={position}
      count={count}
      onDiscarded={onDiscarded}
    />,
  );
  return { db, user, onDiscarded, ...view };
}

async function storedIds(): Promise<unknown[]> {
  const { stores } = await readRawDatabase(DATABASE_NAME);
  return stores[STORE].map((record) => (record as { id: unknown }).id);
}

async function discard(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Discard workout/ }));
  await user.click(screen.getByRole("button", { name: "Discard" }));
}

describe("UnreadableSessionSection", () => {
  it("shows the heading, the alert and the button, with no details", async () => {
    const { container } = await renderSection();

    const section = screen.getByRole("region", {
      name: "Workout in progress that can't be read",
    });
    expect(
      within(section).getByRole("heading", {
        level: 2,
        name: "Workout in progress",
      }),
    ).toBeTruthy();
    expect(within(section).getByRole("alert").textContent).toBe(
      "storva can't read this workout in progress, so it can't be resumed or finished. Nothing has been deleted. To start another workout, discard it first.",
    );
    expect(container.querySelectorAll("section > p")).toHaveLength(1);
  });

  it("shows the name and start between the heading and the alert, as plain text", async () => {
    const { container } = await renderSection({
      details: {
        workoutName: "<b>Legs</b>",
        startedAt: STARTED_AT.toISOString(),
      },
    });

    expect(
      [...container.querySelectorAll("section > p")].map((p) => p.textContent),
    ).toEqual([
      "<b>Legs</b>",
      "Started 30 Nov 2026, 18:05",
      expect.stringMatching(/^storva can't read/),
    ]);
    expect(container.querySelector("b")).toBeNull();
  });

  it("adds its position when there are several", async () => {
    await renderSection({ position: 2, count: 3 });

    expect(
      screen.getByRole("region", {
        name: "Workout in progress that can't be read, 2 of 3",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Discard workout that can't be read, 2 of 3",
      }),
    ).toBeTruthy();
  });

  it("lets script focus its heading, without a tab stop (criterion 10b)", async () => {
    const { user } = await renderSection();
    const heading = screen.getByRole("heading", { level: 2 });

    await user.tab();
    expect(document.activeElement).not.toBe(heading);
    heading.focus();
    expect(document.activeElement).toBe(heading);
  });

  it.each<[string, unknown]>([
    ["a string", "a"],
    ["a number", 5],
  ])("discards only its own record, with %s as its key", async (_l, id) => {
    const { user, onDiscarded } = await renderSection({ id });

    await discard(user);

    await waitFor(() => expect(onDiscarded).toHaveBeenCalledTimes(1));
    expect(await storedIds()).toEqual(["kept"]);
  });

  it("reports nothing when the record is no longer there", async () => {
    const { db, user, onDiscarded } = await renderSection();
    await db.workoutSessions.delete("a");

    await discard(user);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onDiscarded).not.toHaveBeenCalled();
    expect(await storedIds()).toEqual(["kept"]);
  });

  it("keeps the record and says so when the delete fails", async () => {
    const { user, onDiscarded } = await renderSection();
    const deletes = spyOnStore(STORE, "delete", () => true);

    await discard(user);

    expect(
      await screen.findByText("Couldn't discard the workout. Try again."),
    ).toBeTruthy();
    expect(deletes.failures).toBe(1);
    expect(onDiscarded).not.toHaveBeenCalled();
    expect(await storedIds()).toEqual(["a", "kept"]);
  });

  it("has no detectable accessibility violations, closed or with the dialog open", async () => {
    const { user, container } = await renderSection({
      details: { workoutName: "Legs", startedAt: STARTED_AT.toISOString() },
    });
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: /^Discard workout/ }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
