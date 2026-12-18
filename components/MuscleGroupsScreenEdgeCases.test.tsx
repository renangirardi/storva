import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import MuscleGroupsScreen from "./MuscleGroupsScreen";

const databases = testDatabaseFactory("storva-muscle-groups-edge-test");
const T1 = new Date("2026-12-17T10:00:00.000Z");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function setup(names: string[] = []) {
  const db = databases.open(() => T1);
  await db.muscleGroups.clear();
  for (const name of names) {
    await db.muscleGroups.add({ id: crypto.randomUUID(), name });
  }
  const user = userEvent.setup();
  render(withAppShell(<MuscleGroupsScreen />, { db }));
  await screen.findByLabelText("New muscle group");
  return { db, user };
}

function visibleNames() {
  return screen
    .queryAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent);
}

describe("MuscleGroupsScreen add edge cases", () => {
  it("refuses an empty field with Enter a name.", async () => {
    const { db, user } = await setup();

    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Enter a name.")).toBeTruthy();
    expect(
      screen.getByLabelText("New muscle group").getAttribute("aria-invalid"),
    ).toBe("true");
    expect(await db.muscleGroups.count()).toBe(0);
  });

  it("refuses a 10,000 character paste with the length message", async () => {
    const { db, user } = await setup();

    await user.click(screen.getByLabelText("New muscle group"));
    await user.paste("x".repeat(10_000));
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(
      await screen.findByText("Name must be 40 characters or fewer."),
    ).toBeTruthy();
    expect(await db.muscleGroups.count()).toBe(0);
  });

  it("writes once when Add is submitted twice in a row", async () => {
    const { db } = await setup();
    const add = vi.spyOn(db.muscleGroups, "add");
    const field = screen.getByLabelText("New muscle group");
    fireEvent.change(field, { target: { value: "Chest" } });
    const form = field.closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(visibleNames()).toEqual(["Chest"]));
    expect(add).toHaveBeenCalledTimes(1);
  });

  it("shows markup and emoji as text and accepts Gluteos beside Glúteos", async () => {
    const { db, user } = await setup(["Glúteos"]);
    const field = screen.getByLabelText("New muscle group");

    for (const name of ["<b>Chest</b>", "💪 Arms", "Gluteos"]) {
      await user.type(field, name);
      await user.click(screen.getByRole("button", { name: "Add" }));
      await waitFor(() => expect(visibleNames()).toContain(name));
    }

    expect(document.querySelector("main b")).toBeNull();
    expect(visibleNames()).toEqual([
      "<b>Chest</b>",
      "💪 Arms",
      "Gluteos",
      "Glúteos",
    ]);
    expect(await db.muscleGroups.count()).toBe(4);
  });

  it("adds a name equal to a deleted default as a new record", async () => {
    const { db, user } = await setup(["Peito"]);
    const [old] = await db.muscleGroups.toArray();
    await act(() => db.muscleGroups.delete(old.id));
    await waitFor(() => expect(visibleNames()).toEqual([]));

    await user.type(screen.getByLabelText("New muscle group"), "Peito");
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => expect(visibleNames()).toEqual(["Peito"]));
    const [created] = await db.muscleGroups.toArray();
    expect(created.id).not.toBe(old.id);
  });

  it("renders 100 groups in order", async () => {
    const names = Array.from(
      { length: 100 },
      (_, i) => `Group ${String(i).padStart(3, "0")}`,
    );
    await setup([...names].reverse());

    expect(visibleNames()).toEqual(names);
  });
});

describe("MuscleGroupsScreen rename edge cases", () => {
  async function openRename(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    const field = screen.getByLabelText("Name");
    await user.clear(field);
    return field;
  }

  it.each([
    ["   ", "Enter a name."],
    ["b".repeat(41), "Name must be 40 characters or fewer."],
  ])("refuses %j with a message and writes nothing", async (typed, message) => {
    const { db, user } = await setup(["Peito"]);
    const field = await openRename(user);

    await user.click(field);
    await user.paste(typed);
    await user.click(screen.getByRole("button", { name: "Save" }));

    const alert = await screen.findByText(message);
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toBe(alert.id);
    expect((await db.muscleGroups.toArray())[0].name).toBe("Peito");
  });

  it("writes nothing when saving the unchanged name", async () => {
    const { db, user } = await setup(["Peito"]);
    const update = vi.spyOn(db.muscleGroups, "update");

    await user.click(screen.getByRole("button", { name: "Rename Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByRole("button", { name: "Rename Peito" }),
    ).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });

  it("checks uniqueness against current data when another window took the name", async () => {
    const { db, user } = await setup(["Peito", "Costas"]);
    const field = await openRename(user);
    await user.type(field, "Chest");
    const costas = (await db.muscleGroups.toArray()).find(
      (group) => group.name === "Costas",
    )!;

    await act(() => db.muscleGroups.update(costas.id, { name: "Chest" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("A muscle group with this name already exists."),
    ).toBeTruthy();
    expect((field as HTMLInputElement).value).toBe("Chest");
  });

  it("writes once when Save is submitted twice in a row", async () => {
    const { db, user } = await setup(["Peito"]);
    const update = vi.spyOn(db.muscleGroups, "update");
    const field = await openRename(user);
    fireEvent.change(field, { target: { value: "Chest" } });
    const form = field.closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    await screen.findByRole("button", { name: "Rename Chest" });
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe("MuscleGroupsScreen delete edge cases", () => {
  it("Escape closes the dialog, changes nothing and focuses Delete", async () => {
    const { db, user } = await setup(["Peito"]);

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));
    // What a browser fires on Escape in a modal dialog (jsdom has none).
    fireEvent(
      await screen.findByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );

    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Delete Peito" }),
      ),
    );
    expect(await db.muscleGroups.count()).toBe(1);
  });

  it("deletes once when the dialog's Delete is pressed twice", async () => {
    const { db, user } = await setup(["Peito"]);
    const remove = vi.spyOn(db.muscleGroups, "delete");

    await user.click(screen.getByRole("button", { name: "Delete Peito" }));
    const confirm = await screen.findByRole("button", { name: "Delete" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(visibleNames()).toEqual([]));
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("says the group no longer exists when it was deleted meanwhile", async () => {
    const { db, user } = await setup(["Peito"]);
    await user.click(screen.getByRole("button", { name: "Delete Peito" }));
    const confirm = await screen.findByRole("button", { name: "Delete" });
    vi.spyOn(db.muscleGroups, "get").mockResolvedValueOnce(undefined);

    await user.click(confirm);

    expect(
      await screen.findByText("This muscle group no longer exists."),
    ).toBeTruthy();
    expect(await db.muscleGroups.count()).toBe(1);
  });
});

describe("MuscleGroupsScreen failure logging", () => {
  it("logs only the error name when a write fails", async () => {
    const { db, user } = await setup();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new TypeError("secret detail Chest");
    vi.spyOn(db.muscleGroups, "add").mockRejectedValue(failure);

    await user.type(screen.getByLabelText("New muscle group"), "Chest");
    await user.click(screen.getByRole("button", { name: "Add" }));
    await screen.findByRole("alert");

    const lines = error.mock.calls.map((call) => String(call[0]));
    const logged = lines.find((line) => line.includes("muscle group"));
    expect(logged).toBeDefined();
    expect(JSON.parse(logged!).context).toEqual({ errorName: "TypeError" });
    expect(logged).not.toContain("secret detail");
  });
});
