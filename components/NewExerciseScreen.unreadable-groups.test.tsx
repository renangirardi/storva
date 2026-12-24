import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import {
  damageGroup,
  storedGroup,
  writeGroupUnseen,
} from "@/testing/unreadableMuscleGroupFixtures";
import NewExerciseScreen from "./NewExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// unreadable-muscle-group-records criterion 5: the create form.
const databases = testDatabaseFactory("storva-new-exercise-groups-unread");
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

async function open() {
  const db = databases.open();
  await db.open();
  return db;
}

async function renderForm(db: Awaited<ReturnType<typeof open>>) {
  const user = userEvent.setup();
  render(withAppShell(<NewExerciseScreen />, { db }));
  await screen.findByRole("checkbox", { name: "Peito" });
  return user;
}

describe("criterion 5: the create form and unreadable groups", () => {
  it("offers the other ten groups", async () => {
    const db = await open();
    await damageGroup(db, "Costas", { name: {} });

    await renderForm(db);

    expect(screen.getAllByRole("checkbox")).toHaveLength(10);
    expect(screen.queryByRole("checkbox", { name: "Costas" })).toBeNull();
  });

  it("stores nothing when a checked group was damaged unseen", async () => {
    const db = await open();
    const damaged = { ...(await storedGroup(db, "Peito")), name: null };
    const user = await renderForm(db);
    const name = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Name",
    });
    await user.type(name, "Fly");
    await user.type(
      screen.getByRole("textbox", { name: "Default load (kg)" }),
      "10",
    );
    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await writeGroupUnseen(db, damaged);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(GONE);
    expect(name.value).toBe("Fly");
    expect(await db.exercises.count()).toBe(0);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("offers Manage muscle groups when every group is unreadable", async () => {
    const db = await open();
    await db.muscleGroups.toCollection().modify({ createdAt: "no" });
    render(withAppShell(<NewExerciseScreen />, { db }));

    const link = await screen.findByRole("link", {
      name: "Manage muscle groups",
    });

    expect(link.getAttribute("href")).toBe("/settings/muscle-groups");
    expect(screen.getByText("No muscle groups yet.")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
