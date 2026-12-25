import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import MuscleGroupsScreen from "./MuscleGroupsScreen";

const databases = testDatabaseFactory("storva-muscle-groups-screen-test");
const T1 = new Date("2026-12-17T10:00:00.000Z");
const T2 = new Date("2026-12-17T11:00:00.000Z");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup(names: string[] = []) {
  let now = T1;
  const db = databases.open(() => now);
  await db.muscleGroups.clear();
  for (const name of names) {
    await db.muscleGroups.add({ id: crypto.randomUUID(), name });
  }
  const user = userEvent.setup();
  render(withAppShell(<MuscleGroupsScreen />, { db }));
  await screen.findByLabelText("New muscle group");
  return { db, user, setNow: (value: Date) => (now = value) };
}

function container(): HTMLElement {
  return document.body.firstElementChild as HTMLElement;
}

function visibleNames() {
  return screen
    .queryAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent);
}

describe("MuscleGroupsScreen list", () => {
  it("says No muscle groups yet. when empty", async () => {
    await setup();

    expect(screen.getByText("No muscle groups yet.")).toBeTruthy();
  });

  it("sorts A-Z ignoring case", async () => {
    await setup(["chest", "Back", "Shoulders"]);

    expect(visibleNames()).toEqual(["Back", "chest", "Shoulders"]);
  });

  it("shows a group written by another window", async () => {
    const { db } = await setup(["Back"]);

    await act(() =>
      db.muscleGroups.add({ id: crypto.randomUUID(), name: "Arms" }),
    );

    await waitFor(() => expect(visibleNames()).toEqual(["Arms", "Back"]));
  });

  it("keeps buttons at least touch-target tall and passes axe", async () => {
    await setup(["Back"]);

    for (const name of ["Add", "Rename Back", "Delete Back"]) {
      const button = screen.getByRole("button", { name });
      expect(button.style.minHeight).toBe(`${sizing.touchTarget}px`);
    }
    expect(await axe(container())).toHaveNoViolations();
  });

  it("passes axe in the rename and delete-dialog states", async () => {
    const { user } = await setup(["Back", "Chest"]);

    await user.click(screen.getByRole("button", { name: "Rename Back" }));
    expect(await axe(container())).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Delete Chest" }));
    expect(await axe(container())).toHaveNoViolations();
  });
});

describe("MuscleGroupsScreen add", () => {
  it("stores the normalised name, clears and focuses the field", async () => {
    const { db, user } = await setup();
    const field = screen.getByLabelText("New muscle group");

    await user.type(field, "  Upper   back ");
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => expect(visibleNames()).toEqual(["Upper back"]));
    const [stored] = await db.muscleGroups.toArray();
    expect(stored).toMatchObject({
      name: "Upper back",
      createdAt: T1.toISOString(),
      updatedAt: T1.toISOString(),
    });
    expect((field as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(field);
  });

  it("submits with Enter", async () => {
    await setup();

    await userEvent.type(
      screen.getByLabelText("New muscle group"),
      "Chest{Enter}",
    );

    await waitFor(() => expect(visibleNames()).toEqual(["Chest"]));
  });

  it.each([
    ["   ", "Enter a name."],
    ["a".repeat(41), "Name must be 40 characters or fewer."],
    ["PEITO", "A muscle group with this name already exists."],
  ])("refuses %j with a message and stores nothing", async (typed, message) => {
    const { db, user } = await setup(["Peito"]);
    const field = screen.getByLabelText("New muscle group");

    await user.type(field, typed);
    await user.click(screen.getByRole("button", { name: "Add" }));

    const alert = await screen.findByText(message);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toBe(alert.id);
    expect(await db.muscleGroups.count()).toBe(1);
  });

  it("keeps the typed text and alerts when the write fails", async () => {
    const { db, user } = await setup();
    vi.spyOn(db.muscleGroups, "add").mockRejectedValue(new Error("boom"));
    const field = screen.getByLabelText("New muscle group");

    await user.type(field, "Chest");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the muscle group. Try again.",
    );
    expect((field as HTMLInputElement).value).toBe("Chest");
    expect(await db.muscleGroups.count()).toBe(0);
  });
});

describe("MuscleGroupsScreen rename", () => {
  it("renames with Save, keeps id and createdAt and focuses Rename", async () => {
    const { db, user, setNow } = await setup(["Peito", "Costas"]);
    const before = (await db.muscleGroups.toArray()).find(
      (group) => group.name === "Peito",
    )!;
    setNow(T2);

    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    const field = screen.getByLabelText("Name") as HTMLInputElement;
    expect(field.value).toBe("Peito");
    expect(document.activeElement).toBe(field);
    await user.clear(field);
    await user.type(field, "Chest");
    await user.click(screen.getByRole("button", { name: "Save" }));

    const button = await screen.findByRole("button", { name: "Rename Chest" });
    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(await db.muscleGroups.get(before.id)).toEqual({
      ...before,
      name: "Chest",
      updatedAt: T2.toISOString(),
    });
  });

  it("accepts a change of casing and refuses another group's name", async () => {
    const { user } = await setup(["Peito", "Costas"]);

    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    const field = screen.getByLabelText("Name");
    await user.clear(field);
    await user.type(field, "costas");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("A muscle group with this name already exists."),
    ).toBeTruthy();

    await user.clear(field);
    await user.type(field, "PEITO");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("button", { name: "Rename PEITO" }),
    ).toBeTruthy();
  });

  it.each(["Cancel", "Escape"])("%s changes nothing", async (how) => {
    const { db, user } = await setup(["Peito"]);

    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    await user.type(screen.getByLabelText("Name"), "X");
    if (how === "Cancel") {
      await user.click(screen.getByRole("button", { name: "Cancel" }));
    } else {
      await user.keyboard("{Escape}");
    }

    const button = await screen.findByRole("button", { name: "Rename Peito" });
    expect(document.activeElement).toBe(button);
    expect((await db.muscleGroups.toArray())[0].name).toBe("Peito");
  });

  it("closes the first rename, unsaved, when another opens", async () => {
    const { user } = await setup(["Peito", "Costas"]);

    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    await user.type(screen.getByLabelText("Name"), "X");
    await user.click(screen.getByRole("button", { name: "Rename Costas" }));

    expect(screen.getAllByLabelText("Name")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Rename Peito" })).toBeTruthy();
  });

  it("says the group no longer exists when it was deleted meanwhile", async () => {
    const { db, user } = await setup(["Peito"]);
    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    const field = screen.getByLabelText("Name");
    await user.type(field, "2");
    // Stop the live update from removing the row before Save is pressed.
    const [group] = await db.muscleGroups.toArray();
    vi.spyOn(db.muscleGroups, "get").mockResolvedValueOnce(undefined);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("This muscle group no longer exists."),
    ).toBeTruthy();
    expect((await db.muscleGroups.get(group.id))?.name).toBe("Peito");
  });

  it("keeps the typed text and alerts when saving fails", async () => {
    const { db, user } = await setup(["Peito"]);
    vi.spyOn(db.muscleGroups, "update").mockRejectedValue(new Error("boom"));

    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    await user.type(screen.getByLabelText("Name"), "2");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the muscle group. Try again.",
    );
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe(
      "Peito2",
    );
    expect((await db.muscleGroups.toArray())[0].name).toBe("Peito");
  });
});

describe("MuscleGroupsScreen delete", () => {
  it("asks first; Cancel changes nothing and returns focus to Delete", async () => {
    const { db, user } = await setup(["Peito"]);

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));
    expect(
      await screen.findByText(`Delete "Peito"? This can't be undone.`),
    ).toBeTruthy();
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Delete Peito" }),
      ),
    );
    expect(await db.muscleGroups.count()).toBe(1);
  });

  it("removes the group and focuses the New muscle group field", async () => {
    const { db, user } = await setup(["Peito", "Costas"]);

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() => expect(visibleNames()).toEqual(["Costas"]));
    expect(await db.muscleGroups.count()).toBe(1);
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByLabelText("New muscle group"),
      ),
    );
  });

  it("alerts and deletes nothing when the write fails", async () => {
    const { db, user } = await setup(["Peito"]);
    vi.spyOn(db.muscleGroups, "delete").mockRejectedValue(new Error("boom"));

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't delete the muscle group. Try again.",
    );
    expect(await db.muscleGroups.count()).toBe(1);
  });
});
