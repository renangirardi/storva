import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  damageGroup,
  deleteButton,
  EXPLANATION,
  LABEL,
  lines,
  nullNamePeito,
  renderGroups,
  sectionItems,
} from "@/testing/unreadableMuscleGroupFixtures";

// unreadable-muscle-group-records: one item of the section, on
// /settings/muscle-groups.
const databases = testDatabaseFactory("storva-unreadable-group-item-test");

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

describe("an item's details", () => {
  it.each([
    ["blank", "   "],
    ["41 characters long", "n".repeat(41)],
    ["a number", 987654],
  ])("shows no stored name that is %s", async (_case, name) => {
    const db = await open();
    await damageGroup(db, "Peito", { name });
    await renderGroups(db);

    expect(sectionItems().map(lines)).toEqual([[LABEL, EXPLANATION]]);
  });

  it("shows a name with markup as plain text, also in the dialog", async () => {
    const db = await open();
    await damageGroup(db, "Peito", { name: "<b>Peito</b>", createdAt: "x" });
    const { user, container } = await renderGroups(db);

    await user.click(await deleteButton());

    expect((await screen.findByRole("dialog")).textContent).toContain(
      `Delete "<b>Peito</b>"? This can't be undone.`,
    );
    expect(sectionItems()[0].textContent).toContain("<b>Peito</b>");
    expect(container.querySelector("b")).toBeNull();
  });
});

describe("an item's accessibility and layout", () => {
  it("passes axe with the blocked message", async () => {
    const db = await open();
    const peito = await nullNamePeito(db);
    await db.exercises.add(loadExercise("Fly", { muscleGroupIds: [peito.id] }));
    const { user, container } = await renderGroups(db);

    await user.click(await deleteButton());
    await screen.findByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has touch-sized buttons and wraps a long name", async () => {
    const db = await open();
    await damageGroup(db, "Peito", { createdAt: "yesterday" });
    await renderGroups(db);

    const button = await deleteButton();

    expect(button.style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(sectionItems()[0].style.overflowWrap).toBe("anywhere");
  });
});
