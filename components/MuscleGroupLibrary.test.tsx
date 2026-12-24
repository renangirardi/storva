import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { seededGroupId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addField,
  DELETE,
  deleteButton,
  EXPLANATION,
  LABEL,
  lines,
  nullNamePeito,
  renderGroups,
  SECTION,
  sectionHeading,
  sectionItems,
  twoDamaged,
} from "@/testing/unreadableMuscleGroupFixtures";
import MuscleGroupsScreen from "./MuscleGroupsScreen";

// unreadable-muscle-group-records: what the loaded list shows, on
// /settings/muscle-groups.
const databases = testDatabaseFactory("storva-muscle-group-library-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function open() {
  const db = databases.open();
  await db.open();
  return db;
}

const OTHERS = [
  "Abdômen (Core)",
  "Antebraço",
  "Bíceps",
  "Glúteos",
  "Ombros",
  "Panturrilha",
  "Posterior de Coxa",
  "Quadríceps",
  "Tríceps",
];

const rowNames = () =>
  screen
    .getAllByRole("button", { name: /^Rename / })
    .map((button) => button.getAttribute("aria-label")!.slice(7));

describe("criterion 2: the section", () => {
  it("lists both damaged groups first, the named one on top", async () => {
    const db = await open();
    await twoDamaged(db);
    await renderGroups(db);

    expect(
      sectionHeading().compareDocumentPosition(addField()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(sectionItems().map(lines)).toEqual([
      [LABEL, "Peito", EXPLANATION],
      [LABEL, EXPLANATION],
    ]);
    expect(await deleteButton(", 1 of 2")).toBeTruthy();
    expect(await deleteButton(", 2 of 2")).toBeTruthy();
    expect(rowNames()).toEqual(OTHERS);
    expect(screen.queryByRole("button", { name: "Rename Peito" })).toBeNull();
  });

  it("keeps the other nine groups renamable and deletable", async () => {
    const db = await open();
    await twoDamaged(db);
    const { user } = await renderGroups(db);

    await user.click(screen.getByRole("button", { name: "Rename Ombros" }));
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Shoulders{Enter}");
    expect(
      await screen.findByRole("button", { name: "Rename Shoulders" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Delete Bíceps" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Delete Bíceps" }),
      ).toBeNull(),
    );
  });

  it("says No other muscle groups. with only a damaged one", async () => {
    const db = await open();
    const peito = await nullNamePeito(db);
    await db.muscleGroups.clear();
    await db.table(db.muscleGroups.name).add(peito);
    await renderGroups(db);

    expect(sectionHeading()).toBeTruthy();
    expect(screen.getByText("No other muscle groups.")).toBeTruthy();
    expect(screen.queryByText("No muscle groups yet.")).toBeNull();
    expect(screen.getByRole("button", { name: DELETE }).textContent).toBe(
      "Delete muscle group",
    );
  });
});

describe("the section's edges", () => {
  it("shows no section when every group can be read", async () => {
    const db = await open();
    await renderGroups(db);

    expect(screen.queryByRole("heading", { name: SECTION })).toBeNull();
  });

  it("treats a valid group named like the label as an ordinary row", async () => {
    const db = await open();
    await db.muscleGroups.add({ id: crypto.randomUUID(), name: LABEL });
    await renderGroups(db);

    expect(
      screen.getByRole("button", { name: `Rename ${LABEL}` }),
    ).toBeTruthy();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("replaces a row and its open rename once the damage is seen", async () => {
    const db = await open();
    const { user } = await renderGroups(db);
    await user.click(screen.getByRole("button", { name: "Rename Peito" }));

    const id = await seededGroupId(db);
    await db.muscleGroups.update(id, { name: null as never });

    expect(await deleteButton()).toBeTruthy();
    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("shows the load failure and no section", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = await open();
    await nullNamePeito(db);
    vi.spyOn(db.muscleGroups, "toArray").mockRejectedValue(new Error("boom"));
    render(withAppShell(<MuscleGroupsScreen />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your muscle groups. Reload storva to try again.",
    );
    expect(screen.queryByRole("region")).toBeNull();
  });
});

describe("the section's accessibility", () => {
  it("passes axe, also with the dialog open", async () => {
    const db = await open();
    await twoDamaged(db);
    const { user, container } = await renderGroups(db);
    const button = await deleteButton(", 1 of 2");

    expect(await axe(container)).toHaveNoViolations();
    await user.click(button);
    await screen.findByRole("dialog");
    expect(await axe(container)).toHaveNoViolations();
  });
});
