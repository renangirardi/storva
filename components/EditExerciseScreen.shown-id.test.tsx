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
import { resetNavigation } from "@/testing/nextNavigation";
import { damageExercise } from "@/testing/unreadableExerciseFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, scope items 4, 5 and 9: what the
// mounted screen remembers belongs to the exercise id it shows.
const databases = testDatabaseFactory("storva-edit-shown-id-test");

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
  const muscleGroupIds = [await seededGroupId(db)];
  const bench = loadExercise("Bench press", { muscleGroupIds });
  const squat = loadExercise("Squat", { muscleGroupIds });
  await db.exercises.bulkAdd([bench, squat]);
  const view = renderEditScreen(db, `id=${bench.id}`);
  await formFor("Bench press");
  return { db, bench, squat, ...view };
}

type View = Awaited<ReturnType<typeof editBench>>;

async function formFor(name: string) {
  await waitFor(() => expect(nameField().value).toBe(name));
  await act(async () => {});
}

/** Another window's write, with its change notification. */
function damageElsewhere({ db, bench }: View) {
  return db.table("exercises").update(bench.id, { measurement: null });
}

const save = ({ user }: View) =>
  user.click(screen.getByRole("button", { name: "Save" }));

const notFound = () => screen.queryByText("Exercise not found.");

/** Another window changes the kind, and `Save` runs before this one knows. */
async function saveAfterKindChange(view: View) {
  await damageExercise(view.db, view.bench.id, {
    measurement: { kind: "duration", defaultDurationSec: 60 },
  });
  await save(view);
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Exercise not found.",
  );
}

describe("focus after the id changes on the mounted screen", () => {
  it("does not move for an exercise damaged while another id was shown", async () => {
    const view = await editBench();
    await view.db.table("exercises").update(view.squat.id, {
      measurement: null,
    });
    view.goTo(`id=${view.squat.id}`);
    await unreadableState();
    expect(screen.getByText("Squat")).toBeTruthy();
    await damageElsewhere(view);

    view.goTo(`id=${view.bench.id}`);
    await screen.findByText("Bench press");
    await unreadableState();

    expect(document.activeElement).toBe(document.body);
  });
});

describe("damage after an earlier repair on the same id", () => {
  async function repairedOnce() {
    const view = await editBench();
    await damageElsewhere(view);
    await unreadableState();
    await view.db.exercises.put(view.bench);
    await formFor("Bench press");
    act(() => nameField().focus());
    return view;
  }

  it("moves focus again when the damage is seen live", async () => {
    const view = await repairedOnce();

    await damageElsewhere(view);
    const label = await unreadableState();

    await waitFor(() => expect(document.activeElement).toBe(label));
  });

  it("moves focus again when Save is what finds it", async () => {
    const view = await repairedOnce();
    await damageExercise(view.db, view.bench.id, { measurement: null });

    await save(view);
    const label = await unreadableState();

    await waitFor(() => expect(document.activeElement).toBe(label));
  });
});

describe("Exercise not found. after a save that found the kind changed", () => {
  it("gives way to the form after damage and a later repair, each seen live", async () => {
    const view = await editBench();
    await saveAfterKindChange(view);

    await damageElsewhere(view);
    await unreadableState();
    await view.db.exercises.put(view.bench);

    await formFor("Bench press");
    expect(notFound()).toBeNull();
  });

  it("is not carried to another id, nor back to the first", async () => {
    const view = await editBench();
    await saveAfterKindChange(view);

    view.goTo(`id=${view.squat.id}`);
    await formFor("Squat");
    expect(notFound()).toBeNull();

    view.goTo(`id=${view.bench.id}`);
    await formFor("Bench press");
    expect(notFound()).toBeNull();
  });
});
