import { render, screen, waitFor, within } from "@testing-library/react";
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
import ExerciseList from "./ExerciseList";
import NewExerciseScreen from "./NewExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-exercise-groups-edge-test");
const DANGLING = "00000000-0000-4000-8000-0000000000ff";

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function openDb() {
  const db = databases.open(() => new Date("2026-12-18T10:00:00.000Z"));
  await db.open();
  return db;
}

describe("exercise muscle groups, edge cases (exercise-muscle-groups)", () => {
  it("saves once when Save is pressed twice quickly on create", async () => {
    const db = await openDb();
    const user = userEvent.setup();
    render(withAppShell(<NewExerciseScreen />, { db }));
    await screen.findByRole("textbox", { name: "Name" });
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Bench");
    await user.type(
      screen.getByRole("textbox", { name: "Default load (kg)" }),
      "10",
    );
    await user.click(screen.getByRole("checkbox", { name: "Peito" }));

    const save = screen.getByRole("button", { name: "Save" });
    await user.dblClick(save);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(await db.exercises.count()).toBe(1);
  });

  it("shows the missing-group message on create when a group goes between read and write, keeping the name", async () => {
    const db = await openDb();
    const peito = await seededGroupId(db);
    const get = db.muscleGroups.bulkGet.bind(db.muscleGroups);
    vi.spyOn(db.muscleGroups, "bulkGet").mockImplementation((keys) =>
      db.muscleGroups.delete(peito).then(() => get(keys)),
    );
    const user = userEvent.setup();
    render(withAppShell(<NewExerciseScreen />, { db }));
    await screen.findByRole("textbox", { name: "Name" });
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Bench");
    await user.type(
      screen.getByRole("textbox", { name: "Default load (kg)" }),
      "10",
    );
    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("checkbox", { name: "Costas" }));

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "A chosen muscle group no longer exists. Check your choice and save again.",
    );
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value,
    ).toBe("Bench");
    expect(await db.exercises.count()).toBe(0);
  });

  it("shows group names with markup and Unicode as plain text in the picker", async () => {
    const db = await openDb();
    await db.muscleGroups.bulkAdd([
      { id: crypto.randomUUID(), name: "<b>Chest</b>" },
      { id: crypto.randomUUID(), name: "Pescoço" },
    ] as never);
    render(withAppShell(<NewExerciseScreen />, { db }));

    expect(
      await screen.findByRole("checkbox", { name: "<b>Chest</b>" }),
    ).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Pescoço" })).toBeTruthy();
    expect(document.querySelector("b")).toBeNull();
  });

  it("does not show a dangling id in the form and drops it on the next save", async () => {
    const db = await openDb();
    const peito = await seededGroupId(db);
    const bench = loadExercise("Bench press", {
      muscleGroupIds: [peito, DANGLING],
    });
    await db.exercises.add(bench);
    setSearchParams(`id=${bench.id}`);
    const user = userEvent.setup();
    render(withAppShell(<EditExerciseScreen />, { db }));
    await screen.findByRole("textbox", { name: "Name" });
    const group = screen.getByRole("group", { name: "Muscle groups" });
    expect(within(group).getAllByRole("checkbox")).toHaveLength(11);

    await user.click(screen.getByRole("checkbox", { name: "Costas" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    const stored = (await db.exercises.get(bench.id))?.muscleGroupIds ?? [];
    expect([...stored].sort()).toEqual(
      [peito, await seededGroupId(db, "Costas")].sort(),
    );
  });

  it("replaces a malformed muscleGroupIds when saved from the edit form", async () => {
    const db = await openDb();
    const odd = { ...loadExercise("Odd"), muscleGroupIds: "Peito" } as never;
    await db.exercises.add(odd);
    setSearchParams(`id=${(odd as { id: string }).id}`);
    const user = userEvent.setup();
    render(withAppShell(<EditExerciseScreen />, { db }));
    await screen.findByRole("textbox", { name: "Name" });
    expect(
      screen.getAllByRole<HTMLInputElement>("checkbox").some((b) => b.checked),
    ).toBe(false);

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    expect(
      (await db.exercises.get((odd as { id: string }).id))?.muscleGroupIds,
    ).toEqual([await seededGroupId(db)]);
  });

  it("wraps an exercise linked to all groups, a long name and a markup name on /exercises", async () => {
    const db = await openDb();
    const longName = "L".repeat(40);
    await db.muscleGroups.bulkAdd([
      { id: crypto.randomUUID(), name: longName },
      { id: crypto.randomUUID(), name: "<b>Chest</b>" },
    ] as never);
    const ids = (await db.muscleGroups.toArray()).map((g) => g.id);
    await db.exercises.add(loadExercise("Everything", { muscleGroupIds: ids }));
    render(withAppShell(<ExerciseList />, { db }));
    await screen.findByRole("list");

    const link = screen.getByRole("link", { name: /^Everything / });
    const badges = Array.from(link.children[2].children) as HTMLElement[];
    expect(badges).toHaveLength(13);
    expect(badges.map((b) => b.textContent)).toContain(longName);
    expect(badges.map((b) => b.textContent)).toContain("<b>Chest</b>");
    expect(link.querySelector("b")).toBeNull();
    expect(badges[0].style.overflowWrap).not.toBe("");
  });

  it("shows No muscle groups for a dangling id and non-string entries without crashing", async () => {
    const db = await openDb();
    await db.exercises.bulkAdd([
      loadExercise("Dangling", { muscleGroupIds: [DANGLING] }),
      { ...loadExercise("Mixed"), muscleGroupIds: [1, null] } as never,
    ]);
    render(withAppShell(<ExerciseList />, { db }));
    await screen.findByRole("list");

    for (const name of ["Dangling", "Mixed"]) {
      const link = screen.getByRole("link", { name: new RegExp(`^${name} `) });
      expect(link.children[2].textContent).toBe("No muscle groups");
    }
  });
});
