import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nameField, renderEditScreen } from "@/testing/editExerciseHarness";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { addRawExercises } from "@/testing/unreadableExerciseFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, criterion 5: damaged `muscleGroupIds`.
const databases = testDatabaseFactory("storva-edit-damaged-groups-test");

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function openBench(groupIds: (peito: string) => unknown) {
  const db = databases.open();
  const peito = await seededGroupId(db);
  const bench = loadExercise("Bench press", {
    loadKg: 12.5,
    reps: 8,
    restSec: 120,
  });
  await addRawExercises(db, { ...bench, muscleGroupIds: groupIds(peito) });
  const view = renderEditScreen(db, `id=${bench.id}`);
  await screen.findByRole("textbox", { name: "Name" });
  return { db, peito, bench, ...view };
}

const checked = () =>
  screen
    .queryAllByRole<HTMLInputElement>("checkbox")
    .filter((box) => box.checked);

const peitoBox = () =>
  screen.getByRole<HTMLInputElement>("checkbox", { name: "Peito" });

const save = (user: Awaited<ReturnType<typeof openBench>>["user"]) =>
  user.click(screen.getByRole("button", { name: "Save" }));

describe("the edit form of an exercise with damaged muscle group ids", () => {
  it.each([
    ["5", 5],
    ["{}", {}],
    ["true", true],
  ])(
    "opens with its values and no group checked for %s, and saves once one is",
    async (_label, stored) => {
      const { db, peito, bench, user } = await openBench(() => stored);
      expect([
        nameField().value,
        screen.getByRole<HTMLInputElement>("textbox", {
          name: "Default load (kg)",
        }).value,
        screen.getByRole<HTMLInputElement>("textbox", { name: "Default reps" })
          .value,
      ]).toEqual(["Bench press", "12.5", "8"]);
      expect(checked()).toEqual([]);

      await save(user);

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Choose at least one muscle group.",
      );

      await user.click(peitoBox());
      await save(user);

      await waitFor(() =>
        expect(routerPush).toHaveBeenCalledWith("/exercises"),
      );
      expect((await db.exercises.get(bench.id))?.muscleGroupIds).toEqual([
        peito,
      ]);
    },
  );

  it("checks a repeated id once and stores it once", async () => {
    const { db, peito, bench, user } = await openBench((id) => [id, id]);
    expect(checked()).toEqual([peitoBox()]);

    await save(user);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect((await db.exercises.get(bench.id))?.muscleGroupIds).toEqual([peito]);
  });

  it("ignores entries that match no group", async () => {
    const { db, peito, bench, user } = await openBench((id) => [
      null,
      id,
      "no-such-group",
    ]);
    expect(checked()).toEqual([peitoBox()]);

    await save(user);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect((await db.exercises.get(bench.id))?.muscleGroupIds).toEqual([peito]);
  });
});
