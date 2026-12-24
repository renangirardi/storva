import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addField,
  deleteButton,
  renderGroups,
  SECTION,
  sectionHeading,
  sectionItems,
  twoDamaged,
  UNNAMED_QUESTION,
} from "@/testing/unreadableMuscleGroupFixtures";

// unreadable-muscle-group-records criterion 3: delete, by any key.
const databases = testDatabaseFactory("storva-unreadable-group-delete-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function firstState() {
  const db = databases.open();
  await db.open();
  const damaged = await twoDamaged(db);
  return { db, ...damaged, ...(await renderGroups(db)) };
}

async function confirmDelete(user: {
  click: (element: Element) => Promise<void>;
}) {
  await user.click(screen.getByRole("button", { name: "Delete" }));
}

const focused = (element: () => Element) =>
  waitFor(() => expect(document.activeElement).toBe(element()));

/** A record under `key`, damaged only by it unless `name` says otherwise. */
const keyed = (key: IDBValidKey, name: string) => ({
  id: key,
  name,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
});

describe("criterion 3: delete, by any key", () => {
  it.each(["Cancel", "Escape"])(
    "asks with the name, and %s deletes nothing",
    async (how) => {
      const { db, user } = await firstState();
      const button = await deleteButton(", 1 of 2");

      await user.click(button);
      const dialog = await screen.findByRole("dialog");
      expect(dialog.querySelector("p")!.textContent).toBe(
        `Delete "Peito"? This can't be undone.`,
      );
      const cancel = screen.getByRole("button", { name: "Cancel" });
      await focused(() => cancel);
      if (how === "Cancel") {
        await user.click(cancel);
      } else {
        // What a browser fires on Escape in a modal dialog (jsdom has none).
        fireEvent(dialog, new Event("cancel", { cancelable: true }));
      }

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await focused(() => button);
      expect(await db.muscleGroups.count()).toBe(11);
    },
  );

  it("removes each in turn, moving focus to the heading then the field", async () => {
    const { db, user, peito, costas } = await firstState();

    await user.click(await deleteButton(", 1 of 2"));
    await screen.findByRole("dialog");
    await confirmDelete(user);
    await focused(sectionHeading);
    expect(await db.muscleGroups.get(peito.id)).toBeUndefined();
    expect(await db.muscleGroups.get(costas.id)).toEqual(costas);
    expect(await db.muscleGroups.count()).toBe(10);

    await user.click(await deleteButton());
    expect(
      (await screen.findByRole("dialog")).querySelector("p")!.textContent,
    ).toBe(UNNAMED_QUESTION);
    await confirmDelete(user);
    await focused(addField);
    expect(screen.queryByRole("heading", { name: SECTION })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.muscleGroups.count()).toBe(9);
  });

  it("makes one delete for two quick taps", async () => {
    const { db, user } = await firstState();
    await user.click(await deleteButton(", 1 of 2"));
    await screen.findByRole("dialog");
    const remove = vi.spyOn(db.muscleGroups, "delete");
    const confirm = screen.getByRole("button", { name: "Delete" });

    act(() => {
      confirm.click();
      confirm.click();
    });

    await waitFor(() => expect(sectionItems()).toHaveLength(1));
    await focused(sectionHeading);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('deletes the item of 5 and leaves the one under "5"', async () => {
    const db = databases.open();
    await db.open();
    await db
      .table(db.muscleGroups.name)
      .bulkAdd([keyed("5", "Same"), keyed(5, "Same")]);
    const { user } = await renderGroups(db);

    // Same name: primary-key order puts the number first.
    await user.click(await deleteButton(", 1 of 2"));
    await screen.findByRole("dialog");
    await confirmDelete(user);

    await focused(sectionHeading);
    expect(await db.muscleGroups.get(5 as never)).toBeUndefined();
    expect(await db.muscleGroups.get("5")).toEqual(keyed("5", "Same"));
  });

  it.each<[string, IDBValidKey]>([
    ["a date", new Date("2026-01-01T00:00:00.000Z")],
    ["an array", ["a", 1]],
    ["the empty text", ""],
  ])("deletes an item stored under %s", async (_case, key) => {
    const db = databases.open();
    await db.open();
    await db.table(db.muscleGroups.name).add(keyed(key, "Odd"));
    const { user } = await renderGroups(db);

    await user.click(await deleteButton());
    await screen.findByRole("dialog");
    await confirmDelete(user);

    await focused(addField);
    expect(await db.muscleGroups.count()).toBe(11);
  });

  it("re-creates no group when the database is opened again", async () => {
    const { db, user } = await firstState();
    for (const suffix of [", 1 of 2", ""]) {
      await user.click(await deleteButton(suffix));
      await screen.findByRole("dialog");
      await confirmDelete(user);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
    await focused(addField);
    const before = await db.muscleGroups.toArray();
    db.close();

    const reopened = new StorvaDatabase({ name: db.name });
    const after = await reopened.muscleGroups.toArray();
    reopened.close();

    expect(after).toEqual(before);
    expect(after).toHaveLength(9);
  });
});
