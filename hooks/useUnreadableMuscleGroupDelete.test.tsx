import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderEditScreen } from "@/testing/editExerciseHarness";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { deleteRawRecord, spyOnStore } from "@/testing/rawIndexedDb";
import { addRawExercises } from "@/testing/unreadableExerciseFixtures";
import {
  addField,
  deleteButton,
  nullNamePeito,
  renderGroups,
  sectionHeading,
  sectionItems,
  storedGroup,
  twoDamaged,
  writeGroupUnseen,
} from "@/testing/unreadableMuscleGroupFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-muscle-group-records criterion 4: blocked, changed or failed.
// The hook's flow, driven through the screens that use it.
const databases = testDatabaseFactory(
  "storva-use-unreadable-group-delete-test",
);
const BLOCKED =
  "This muscle group is used by these exercises: Bench press, Push-up. " +
  "Remove it from them first.";
const HOW =
  "It isn't shown on them. Open each one, check its muscle groups and save it.";
const FAILED = "Couldn't delete the muscle group. Try again.";

// Several screens in one test; slow when files run together.
vi.setConfig({ testTimeout: 20000 });

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

/** Null-name `Peito`, and the two exercises that can be linked to it. */
async function setup() {
  const db = databases.open();
  await db.open();
  const original = await storedGroup(db, "Peito");
  const triceps = await seededGroupId(db, "Tríceps");
  const peito = await nullNamePeito(db);
  const bench = loadExercise("Bench press", {
    muscleGroupIds: [peito.id, triceps],
  });
  const pushUp = loadExercise("Push-up", { muscleGroupIds: [peito.id] });
  const link = () => db.exercises.bulkAdd([pushUp, bench]);
  return { db, original, triceps, peito, bench, pushUp, link };
}

async function alertLines(): Promise<(string | null)[]> {
  const alert = await screen.findByRole("alert");
  await act(async () => {});
  return Array.from(alert.querySelectorAll("p"), (line) => line.textContent);
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  const button = await deleteButton();
  await user.click(button);
  await screen.findByRole("dialog");
  return button;
}

async function confirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

const focused = (element: () => Element) =>
  waitFor(() => expect(document.activeElement).toBe(element()));

describe("criterion 4: a blocked delete", () => {
  it("opens no dialog, deletes nothing and says how to unlink", async () => {
    const { db, peito, link } = await setup();
    await link();
    const exercises = await db.exercises.toArray();
    const { user } = await renderGroups(db);
    const button = await deleteButton();

    await user.click(button);

    expect(await alertLines()).toEqual([BLOCKED, HOW]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(await db.muscleGroups.get(peito.id)).toEqual(peito);
    expect(await db.exercises.toArray()).toEqual(exercises);
  });

  it("says the same when they were linked while the dialog was open", async () => {
    const { db, peito, link } = await setup();
    const { user } = await renderGroups(db);
    const button = await openDialog(user);
    await link();

    await confirm(user);

    expect(await alertLines()).toEqual([BLOCKED, HOW]);
    await focused(() => button);
    expect(await db.muscleGroups.get(peito.id)).toEqual(peito);
  });

  it("names a linked exercise that can't be read as such", async () => {
    const { db, bench } = await setup();
    await addRawExercises(db, { ...bench, measurement: null });
    const { user } = await renderGroups(db);

    await user.click(await deleteButton());

    expect((await alertLines())[0]).toBe(
      "This muscle group is used by these exercises: Bench press " +
        "(unreadable). Remove it from them first.",
    );
  });

  it("is lifted by saving each linked exercise", async () => {
    const { db, triceps, peito, bench, pushUp, link } = await setup();
    await link();

    const first = renderEditScreen(db, `id=${bench.id}`);
    await screen.findByRole("checkbox", { name: "Tríceps" });
    await first.user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(1));
    expect((await db.exercises.get(bench.id))?.muscleGroupIds).toEqual([
      triceps,
    ]);
    first.unmount();

    const second = renderEditScreen(db, `id=${pushUp.id}`);
    const box = await screen.findByRole("checkbox", { name: "Ombros" });
    await second.user.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Choose at least one muscle group.",
    );
    expect(routerPush).toHaveBeenCalledTimes(1);
    await second.user.click(box);
    await second.user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(routerPush).toHaveBeenCalledTimes(2));
    second.unmount();

    const { user } = await renderGroups(db);
    await openDialog(user);
    await confirm(user);
    await focused(addField);
    expect(await db.muscleGroups.get(peito.id)).toBeUndefined();
  });
});

describe("criterion 4: a record changed while the dialog is open", () => {
  it("keeps a repair this window has not seen, then shows its row", async () => {
    const { db, original, peito } = await setup();
    const { user } = await renderGroups(db);
    await openDialog(user);
    await writeGroupUnseen(db, original);

    await confirm(user);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(await db.muscleGroups.get(peito.id)).toEqual(original);
    // The change notification the other window's repair would send.
    await db.table(db.muscleGroups.name).put(original);

    expect(
      await screen.findByRole("button", { name: "Rename Peito" }),
    ).toBeTruthy();
    await focused(addField);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("drops the dialog for a repair this window has seen", async () => {
    const { db, original } = await setup();
    const { user } = await renderGroups(db);
    await openDialog(user);

    await db.table(db.muscleGroups.name).put(original);

    expect(
      await screen.findByRole("button", { name: "Rename Peito" }),
    ).toBeTruthy();
    await focused(addField);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(await db.muscleGroups.count()).toBe(11);
  });

  it("closes the dialog for a delete this window has not seen", async () => {
    const { db, peito } = await setup();
    const { user } = await renderGroups(db);
    await openDialog(user);
    await deleteRawRecord(db.name, db.muscleGroups.name, peito.id);

    await confirm(user);
    expect(screen.queryByRole("alert")).toBeNull();
    // The change notification the other window's delete would send.
    await db.muscleGroups.delete(peito.id);

    await focused(addField);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("closes the dialog for a delete this window has seen", async () => {
    const { db, peito } = await setup();
    const { user } = await renderGroups(db);
    await openDialog(user);

    await db.muscleGroups.delete(peito.id);

    await focused(addField);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("focuses the heading when another of two leaves", async () => {
    const db = databases.open();
    await db.open();
    const { peito } = await twoDamaged(db);
    const { user } = await renderGroups(db);
    await user.click(await deleteButton(", 1 of 2"));
    await screen.findByRole("dialog");

    await db.muscleGroups.delete(peito.id);

    await waitFor(() => expect(sectionItems()).toHaveLength(1));
    await focused(sectionHeading);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("takes no focus when an item with no dialog leaves", async () => {
    const { db, peito } = await setup();
    await renderGroups(db);
    await deleteButton();

    await db.muscleGroups.delete(peito.id);

    await waitFor(() => expect(screen.queryByRole("region")).toBeNull());
    await act(async () => {});
    expect(document.activeElement).toBe(document.body);
  });
});

describe("criterion 4: a failed delete", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("keeps the record, says so and can be tried again", async () => {
    const { db, peito } = await setup();
    const { user } = await renderGroups(db);
    const button = await openDialog(user);
    const store = spyOnStore("muscle_groups", "delete", () => true);

    await confirm(user);

    expect(await alertLines()).toEqual([FAILED]);
    await focused(() => button);
    expect(store.failures).toBe(1);
    const logged = vi.mocked(console.error).mock.calls.map(String).join();
    expect(logged).toContain("Deleting a muscle group failed");
    expect(logged).not.toContain(peito.id);
    expect(logged).not.toContain("Injected failure");
    vi.mocked(IDBObjectStore.prototype.delete).mockRestore();
    expect(await db.muscleGroups.get(peito.id)).toEqual(peito);

    await openDialog(user);
    expect(screen.queryByRole("alert")).toBeNull();
    await confirm(user);
    await focused(addField);
  });

  it("says so when the linked-exercise check can't read", async () => {
    const { db, peito } = await setup();
    const { user } = await renderGroups(db);
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(new Error("boom"));
    const button = await deleteButton();

    await user.click(button);

    expect(await alertLines()).toEqual([FAILED]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(await db.muscleGroups.get(peito.id)).toEqual(peito);
  });
});
