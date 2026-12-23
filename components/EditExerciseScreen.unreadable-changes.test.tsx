import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  nameField,
  renderEditScreen,
  unreadableState,
} from "@/testing/editExerciseHarness";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { spyOnStore } from "@/testing/rawIndexedDb";
import { damageExercise } from "@/testing/unreadableExerciseFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, criterion 3: changed while the form is
// open.
const databases = testDatabaseFactory("storva-edit-unreadable-changes-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function editBench() {
  const db = databases.open();
  const bench = loadExercise("Bench press", {
    muscleGroupIds: [await seededGroupId(db)],
  });
  await db.exercises.add(bench);
  const view = renderEditScreen(db, `id=${bench.id}`);
  await screen.findByRole("textbox", { name: "Name" });
  await view.user.clear(nameField());
  await view.user.type(nameField(), "Incline press");
  return { db, bench, ...view };
}

type View = Awaited<ReturnType<typeof editBench>>;

/** Another window's write, with its change notification. */
function damageElsewhere({ db, bench }: View) {
  return db.table("exercises").update(bench.id, { measurement: null });
}

const save = ({ user }: View) =>
  user.click(screen.getByRole("button", { name: "Save" }));

const homeLink = () => screen.getByRole("link", { name: "Home" });

describe("damage that reaches the open form", () => {
  it("replaces it and moves focus from Name to Unreadable exercise", async () => {
    const view = await editBench();
    expect(document.activeElement).toBe(nameField());

    await damageElsewhere(view);
    const label = await unreadableState();

    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(label));
  });

  it("moves focus to it when focus was already on the page body", async () => {
    const view = await editBench();
    act(() => nameField().blur());
    expect(document.activeElement).toBe(document.body);

    await damageElsewhere(view);
    const label = await unreadableState();

    await waitFor(() => expect(document.activeElement).toBe(label));
  });

  it("leaves focus on the Home link", async () => {
    const view = await editBench();
    act(() => homeLink().focus());

    await damageElsewhere(view);
    await unreadableState();

    expect(document.activeElement).toBe(homeLink());
  });

  it("takes the form's delete dialog with it", async () => {
    const view = await editBench();
    await view.user.click(
      screen.getByRole("button", { name: "Delete exercise" }),
    );
    await screen.findByRole("dialog");

    await damageElsewhere(view);
    const label = await unreadableState();

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(label));
  });

  it("gives way to the stored values, not the typed ones, once repaired", async () => {
    const view = await editBench();
    await damageElsewhere(view);
    await unreadableState();

    await view.db.exercises.put(view.bench);

    await screen.findByRole("textbox", { name: "Name" });
    expect(nameField().value).toBe("Bench press");
  });
});

describe("Save when the damage has not reached this window yet", () => {
  it.each([
    ["a null measurement", { measurement: null }],
    ["a rest of -5", { defaultRestSec: -5 }],
  ])(
    "writes nothing and shows the unreadable state, focused, for %s",
    async (_damage, damage) => {
      const view = await editBench();
      const record = await damageExercise(view.db, view.bench.id, damage);
      expect(screen.queryByText("Unreadable exercise")).toBeNull();
      const store = spyOnStore("exercises", "put");

      await save(view);
      const label = await unreadableState();

      await waitFor(() => expect(document.activeElement).toBe(label));
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(screen.queryByText("Exercise not found.")).toBeNull();
      expect(store.calls).toBe(0);
      expect(await view.db.exercises.toArray()).toEqual([record]);
      expect(routerPush).not.toHaveBeenCalled();
    },
  );

  it("brings the form back with the name Bench press once repaired", async () => {
    const view = await editBench();
    await damageExercise(view.db, view.bench.id, { measurement: null });
    await save(view);
    await unreadableState();

    await view.db.exercises.put(view.bench);

    await screen.findByRole("textbox", { name: "Name" });
    expect(nameField().value).toBe("Bench press");
    expect(screen.queryByText("Unreadable exercise")).toBeNull();
  });

  it("still deletes from the form's dialog, as the user asked", async () => {
    const view = await editBench();
    await view.user.click(
      screen.getByRole("button", { name: "Delete exercise" }),
    );
    await screen.findByRole("dialog");
    await damageExercise(view.db, view.bench.id, { measurement: null });

    await view.user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await view.db.exercises.count()).toBe(0);
  });
});

describe("a database failure during a save", () => {
  it("says the save failed and is not treated as a damaged record", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await editBench();
    const store = spyOnStore("exercises", "get", () => true);

    await save(view);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the exercise. Try again.",
    );
    expect(store.failures).toBeGreaterThan(0);
    expect(screen.queryByText("Unreadable exercise")).toBeNull();
    expect(nameField().value).toBe("Incline press");
  });
});
