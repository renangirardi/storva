import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addField,
  deleteButton,
  EXPLANATION,
  renderGroups,
  storedGroup,
  twoDamaged,
  writeGroupUnseen,
} from "@/testing/unreadableMuscleGroupFixtures";

// unreadable-muscle-group-records criterion 5: adding and renaming.
const databases = testDatabaseFactory("storva-unreadable-group-names-test");
const TAKEN = "A muscle group with this name already exists.";

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function add(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.clear(addField());
  await user.type(addField(), `${name}{Enter}`);
}

const added = (name: string) =>
  screen.findByRole("button", { name: `Rename ${name}` });

describe("criterion 5: adding and renaming beside unreadable groups", () => {
  it("adds and renames, refuses only readable names, changes no damage", async () => {
    const db = databases.open();
    await db.open();
    const { peito, costas } = await twoDamaged(db);
    const { user } = await renderGroups(db);

    await add(user, "Back");
    expect(await added("Back")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Rename Ombros" }));
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Shoulders{Enter}");
    expect(await added("Shoulders")).toBeTruthy();
    await add(user, "Peito");
    expect(await added("Peito")).toBeTruthy();
    await add(user, "BACK");

    expect(await screen.findByText(TAKEN)).toBeTruthy();
    const all = await db.muscleGroups.toArray();
    expect(all.filter(({ name }) => name === "Peito")).toHaveLength(2);
    expect(all).toHaveLength(13);
    expect(await db.muscleGroups.get(peito.id)).toEqual(peito);
    expect(await db.muscleGroups.get(costas.id)).toEqual(costas);
  });

  it("explains, and writes nothing, when the group was damaged unseen", async () => {
    const db = databases.open();
    await db.open();
    const damaged = { ...(await storedGroup(db, "Peito")), createdAt: "no" };
    const { user } = await renderGroups(db);
    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Chest");
    await writeGroupUnseen(db, damaged);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(EXPLANATION);
    expect(await db.muscleGroups.get(damaged.id)).toEqual(damaged);
    // The change notification the other window's write would send.
    await db.table(db.muscleGroups.name).put(damaged);
    expect(await deleteButton()).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText("Name")).toBeNull());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
