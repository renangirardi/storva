import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import MuscleGroupsScreen from "./MuscleGroupsScreen";

const databases = testDatabaseFactory("storva-muscle-groups-in-use-edge-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup() {
  const db = databases.open();
  await db.open();
  const user = userEvent.setup();
  return { db, user };
}

function show(db: Awaited<ReturnType<typeof setup>>["db"]) {
  render(withAppShell(<MuscleGroupsScreen />, { db }));
  return screen.findByLabelText("New muscle group");
}

describe("MuscleGroupsScreen delete block, edge cases (exercise-muscle-groups)", () => {
  it("names thirty exercises A-Z in one message", async () => {
    const { db, user } = await setup();
    const triceps = await seededGroupId(db, "Tríceps");
    const names = Array.from(
      { length: 30 },
      (_, i) => `Exercise ${String(i + 10)}`,
    );
    await db.exercises.bulkAdd(
      [...names]
        .reverse()
        .map((n) => loadExercise(n, { muscleGroupIds: [triceps] })),
    );
    await show(db);

    await user.click(screen.getByRole("button", { name: "Delete Tríceps" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      `This muscle group is used by these exercises: ${names.join(", ")}. Remove it from them first.`,
    );
  });

  it("shows exercise names with markup as plain text", async () => {
    const { db, user } = await setup();
    const peito = await seededGroupId(db);
    await db.exercises.add(
      loadExercise("<b>Fly</b>", { muscleGroupIds: [peito] }),
    );
    const { container } = render(withAppShell(<MuscleGroupsScreen />, { db }));
    await screen.findByLabelText("New muscle group");

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "<b>Fly</b>",
    );
    expect(container.querySelector("b")).toBeNull();
  });

  it("checks once when Delete <name> is pressed again while the check runs", async () => {
    const { db, user } = await setup();
    const peito = await seededGroupId(db);
    await db.exercises.add(loadExercise("Fly", { muscleGroupIds: [peito] }));
    await show(db);
    const real = db.exercises.toArray.bind(db.exercises);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const toArray = vi
      .spyOn(db.exercises, "toArray")
      .mockImplementation(() => gate.then(() => real()) as never);
    const button = screen.getByRole("button", { name: "Delete Peito" });

    await user.click(button);
    await user.click(button);
    release();
    await screen.findByRole("alert");

    expect(toArray).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is not blocked by a dangling id in an exercise, and opens the dialog", async () => {
    const { db, user } = await setup();
    await db.exercises.add(
      loadExercise("Old", {
        muscleGroupIds: ["00000000-0000-4000-8000-0000000000ff"],
      }),
    );
    await show(db);

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));

    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("alerts the failure and opens no dialog when the check itself fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user } = await setup();
    await show(db);
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(new Error("boom"));
    vi.spyOn(db.exercises, "filter").mockImplementation(() => {
      throw new Error("boom");
    });

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the muscle group. Try again.",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
