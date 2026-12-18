import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import {
  resetNavigation,
  routerPush,
  setSearchParams,
} from "@/testing/nextNavigation";
import EditExerciseScreen from "./EditExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-edit-exercise-groups-test");
const EDITED_AT = new Date("2026-12-18T10:00:00.000Z");
const REQUIRED = "Choose at least one muscle group.";

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function renderEditing(groupNames: string[]) {
  const db = databases.open(() => EDITED_AT);
  await db.open();
  const ids = await Promise.all(groupNames.map((n) => seededGroupId(db, n)));
  const bench = loadExercise("Bench press", {
    ...(ids.length > 0 && { muscleGroupIds: ids }),
  });
  await db.exercises.add(bench);
  setSearchParams(`id=${bench.id}`);
  const user = userEvent.setup();
  render(withAppShell(<EditExerciseScreen />, { db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { db, user, bench };
}

function box(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("checkbox", { name });
}

function save(user: ReturnType<typeof userEvent.setup>) {
  return user.click(screen.getByRole("button", { name: "Save" }));
}

describe("EditExerciseScreen muscle groups (exercise-muscle-groups, criterion 3)", () => {
  it("shows only the stored group checked and replaces it on save", async () => {
    const { db, user, bench } = await renderEditing(["Peito"]);
    expect(
      screen
        .getAllByRole("checkbox")
        .filter((b) => (b as HTMLInputElement).checked),
    ).toHaveLength(1);
    expect(box("Peito").checked).toBe(true);

    await user.click(box("Peito"));
    await user.click(box("Costas"));
    await save(user);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect((await db.exercises.get(bench.id))?.muscleGroupIds).toEqual([
      await seededGroupId(db, "Costas"),
    ]);
  });

  it("opens an exercise stored without the field with nothing checked, and refuses an unchanged save", async () => {
    const { db, user, bench } = await renderEditing([]);
    expect(
      screen
        .getAllByRole("checkbox")
        .some((b) => (b as HTMLInputElement).checked),
    ).toBe(false);

    await save(user);

    expect((await screen.findByRole("alert")).textContent).toBe(REQUIRED);
    expect(await db.exercises.get(bench.id)).toEqual(bench);

    await user.click(box("Peito"));
    await save(user);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect((await db.exercises.get(bench.id))?.muscleGroupIds).toEqual([
      await seededGroupId(db),
    ]);
  });

  it("drops a checked group deleted meanwhile: as the only choice the required message shows", async () => {
    const { db, user } = await renderEditing(["Peito"]);

    await db.muscleGroups.delete(await seededGroupId(db));
    await waitFor(() =>
      expect(screen.queryByRole("checkbox", { name: "Peito" })).toBeNull(),
    );
    await save(user);

    expect((await screen.findByRole("alert")).textContent).toBe(REQUIRED);
  });

  it("shows the missing-group message and keeps what was typed when the group goes between read and write", async () => {
    const { db, user, bench } = await renderEditing(["Peito", "Costas"]);
    const costas = await seededGroupId(db, "Costas");
    // The form's list still has the group; the write finds it gone.
    const get = db.muscleGroups.bulkGet.bind(db.muscleGroups);
    vi.spyOn(db.muscleGroups, "bulkGet").mockImplementation((keys) =>
      db.muscleGroups.delete(costas).then(() => get(keys)),
    );
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Bench v2");

    await save(user);

    expect((await screen.findByRole("alert")).textContent).toBe(
      "A chosen muscle group no longer exists. Check your choice and save again.",
    );
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value,
    ).toBe("Bench v2");
    expect((await db.exercises.get(bench.id))?.name).toBe("Bench press");
    expect(routerPush).not.toHaveBeenCalled();
  });
});
