import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { createMuscleGroup } from "@/lib/db/createMuscleGroup";
import { renameMuscleGroup } from "@/lib/db/renameMuscleGroup";
import { MUSCLE_GROUP_MESSAGES } from "@/lib/domain/muscleGroup";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  activateAgain,
  expectAvailable,
  expectBusyWithFocus,
  expectUnavailable,
  twoFrames,
} from "@/testing/heldAction";
import {
  holdStore,
  releaseHeldStores,
  spyOnStore,
} from "@/testing/rawIndexedDb";
import {
  addField,
  renderGroups,
} from "@/testing/unreadableMuscleGroupFixtures";

// Counting spies only: the writes are the real ones, held at the store.
vi.mock("@/lib/db/createMuscleGroup", { spy: true });
vi.mock("@/lib/db/renameMuscleGroup", { spy: true });

// focus-on-unavailable-controls: `Add` and the inline rename.
// axe takes seconds when the whole suite shares the machine.
vi.setConfig({ testTimeout: 20000 });

const databases = testDatabaseFactory("storva-muscle-groups-busy-test");

afterEach(async () => {
  await releaseHeldStores();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await databases.dispose();
});

const button = (name: string) => screen.getByRole("button", { name });
const save = () => button("Save");
const cancel = () => button("Cancel");
const nameField = () => screen.getByRole("textbox", { name: "Name" });

async function setup() {
  const db = databases.open();
  const view = await renderGroups(db);
  await screen.findByRole("button", { name: "Rename Peito" });
  return { db, ...view };
}

/** `New muscle group` filled in, with later writes held. */
async function heldAdd() {
  const view = await setup();
  await view.user.type(addField(), "Forearms");
  const lock = await holdStore(view.db.name, view.db.muscleGroups.name);
  return { ...view, lock };
}

/** `Peito` in rename with a new name, and later writes held. */
async function heldRename() {
  const view = await setup();
  await view.user.click(button("Rename Peito"));
  await view.user.clear(nameField());
  await view.user.type(nameField(), "Chest");
  const lock = await holdStore(view.db.name, view.db.muscleGroups.name);
  return { ...view, lock };
}

type Held = Awaited<ReturnType<typeof heldAdd>>;

async function press({ user }: Held, target: () => HTMLElement) {
  await user.click(target());
  await twoFrames();
}

/** Lets the held write reach the store, where it throws. */
async function failWrite({ lock }: Held, method: "add" | "put") {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const store = spyOnStore("muscle_groups", method, () => true);
  await lock.release();
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe(
      MUSCLE_GROUP_MESSAGES.saveFailed,
    ),
  );
  expect(store.failures).toBe(1);
  await twoFrames();
}

const FORMS = [
  {
    label: "Add",
    open: heldAdd,
    submit: () => button("Add"),
    field: addField,
    write: createMuscleGroup,
    method: "add" as const,
  },
  {
    label: "Save of a rename",
    open: heldRename,
    submit: save,
    field: nameField,
    write: renameMuscleGroup,
    method: "put" as const,
  },
];

describe.each(FORMS)("$label", ({ open, submit, field, write, method }) => {
  it("keeps focus and is aria-disabled while the write is held (criterion 1)", async () => {
    const view = await open();

    await press(view, submit);

    expectBusyWithFocus(submit());
  });

  it("keeps focus, shows the alert and is available again when the write fails (criterion 1)", async () => {
    const view = await open();
    await press(view, submit);
    expectBusyWithFocus(submit());

    await failWrite(view, method);

    expect(document.activeElement).toBe(submit());
    expectAvailable(submit());
  });

  it("makes no second write for a click, Enter or Space on the button (criterion 2)", async () => {
    const view = await open();
    await press(view, submit);
    expectBusyWithFocus(submit());

    await activateAgain(view.user, submit());

    expect(write).toHaveBeenCalledTimes(1);
  });

  it("makes no second write for Enter in the text field, which keeps focus (criterion 2)", async () => {
    const view = await open();
    field().focus();
    await view.user.keyboard("{Enter}");
    await twoFrames();
    expectUnavailable(submit());

    await view.user.keyboard("{Enter}");
    await twoFrames();

    expect(write).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(field());
  });

  it("passes axe and keeps the same inline style while busy (criterion 6)", async () => {
    const view = await open();
    const available = submit().getAttribute("style");

    await press(view, submit);

    expectUnavailable(submit());
    expect(submit().getAttribute("style")).toBe(available);
    expect(await axe(view.container)).toHaveNoViolations();
  });
});

describe("Cancel of a rename", () => {
  it("does nothing while the write is held (criterion 2)", async () => {
    const view = await heldRename();
    await press(view, save);
    expectUnavailable(cancel());

    cancel().focus();
    await activateAgain(view.user, cancel());

    expect(document.activeElement).toBe(cancel());
    expect(nameField()).toBeTruthy();
  });

  it("works again after the write fails (criterion 2)", async () => {
    const view = await heldRename();
    await press(view, save);
    expectUnavailable(cancel());
    await failWrite(view, "put");
    expectAvailable(cancel());

    await view.user.click(cancel());

    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
    expect(document.activeElement).toBe(button("Rename Peito"));
  });

  it("keeps the same inline style while busy (criterion 6)", async () => {
    const view = await heldRename();
    const available = cancel().getAttribute("style");

    await press(view, save);

    expectUnavailable(cancel());
    expect(cancel().getAttribute("style")).toBe(available);
  });
});

describe("focus when a held write succeeds", () => {
  it("moves to Rename of the row once its rename is saved", async () => {
    const view = await heldRename();
    await press(view, save);
    expectBusyWithFocus(save());

    await view.lock.release();

    await waitFor(() =>
      expect(document.activeElement).toBe(button("Rename Chest")),
    );
  });

  it("moves to New muscle group once the group is added", async () => {
    const view = await heldAdd();
    await press(view, () => button("Add"));
    expectBusyWithFocus(button("Add"));

    await view.lock.release();

    await screen.findByRole("button", { name: "Rename Forearms" });
    expect(document.activeElement).toBe(addField());
    expectAvailable(button("Add"));
  });
});
