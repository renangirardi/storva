import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nameField, renderEditScreen } from "@/testing/editExerciseHarness";
import {
  loadExercise,
  seededGroupId,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  damageGroup,
  storedGroup,
  writeGroupUnseen,
} from "@/testing/unreadableMuscleGroupFixtures";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-muscle-group-records criterion 5: the edit form.
const databases = testDatabaseFactory("storva-edit-exercise-groups-unread");
const GONE =
  "A chosen muscle group no longer exists. Check your choice and save again.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function benchWithPeito() {
  const db = databases.open();
  await db.open();
  const bench = loadExercise("Bench press", {
    muscleGroupIds: [await seededGroupId(db)],
  });
  await db.exercises.add(bench);
  return { db, bench };
}

describe("criterion 5: the edit form and unreadable groups", () => {
  it("offers the other ten groups", async () => {
    const { db, bench } = await benchWithPeito();
    await damageGroup(db, "Costas", { name: {} });

    renderEditScreen(db, `id=${bench.id}`);
    await screen.findByRole("checkbox", { name: "Peito" });

    expect(screen.getAllByRole("checkbox")).toHaveLength(10);
    expect(screen.queryByRole("checkbox", { name: "Costas" })).toBeNull();
  });

  it("stores nothing when a checked group was damaged unseen", async () => {
    const { db, bench } = await benchWithPeito();
    const damaged = { ...(await storedGroup(db, "Peito")), name: null };
    const { user } = renderEditScreen(db, `id=${bench.id}`);
    await screen.findByRole("checkbox", { name: "Peito" });
    await user.clear(nameField());
    await user.type(nameField(), "Bench v2");
    await writeGroupUnseen(db, damaged);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(GONE);
    expect(nameField().value).toBe("Bench v2");
    expect(await db.exercises.get(bench.id)).toEqual(bench);
    expect(routerPush).not.toHaveBeenCalled();
  });
});
