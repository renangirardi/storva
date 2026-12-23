import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import {
  fixtureId,
  loadExercise,
  testDatabaseFactory,
  workoutRecord,
} from "@/testing/exerciseFixtures";
import { expectLeadingActionIcon } from "@/testing/actionIcon";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import { colors, sizing } from "@/styles/tokens";
import { toRgb } from "@/testing/colors";
import UnreadableExerciseItem from "./UnreadableExerciseItem";

const databases = testDatabaseFactory("storva-unreadable-item-test");
const LABEL = "Delete exercise that can't be read";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderItem(
  name: string | null = "Bench press",
  seed?: (db: StorvaDatabase, id: string) => Promise<unknown>,
) {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  await addRawExercises(db, withNullMeasurement(bench));
  await seed?.(db, bench.id);
  const onGone = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <ul>
      <UnreadableExerciseItem
        db={db}
        exercise={{ key: bench.id, name: name ?? undefined }}
        deleteLabel={LABEL}
        onGone={onGone}
      />
    </ul>,
  );
  const button = () => screen.getByRole("button", { name: LABEL });
  return { db, bench, onGone, user, button, ...view };
}

function paragraphs(element: Element): (string | null)[] {
  return Array.from(
    element.querySelectorAll(":scope > p"),
    (p) => p.textContent,
  );
}

describe("UnreadableExerciseItem", () => {
  it("shows the label, the name and the explanation, with no link", async () => {
    await renderItem();

    expect(paragraphs(screen.getByRole("listitem"))).toEqual([
      "Unreadable exercise",
      "Bench press",
      "storva can't read this exercise, so it can't be edited. Nothing has been deleted.",
    ]);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows no name line without a usable name", async () => {
    await renderItem(null);

    expect(paragraphs(screen.getByRole("listitem"))).toHaveLength(2);
  });

  it("shows markup in a name as text, and wraps a long one", async () => {
    const name = `<b>${"x".repeat(53)}</b>`;
    const { container } = await renderItem(name);

    expect(screen.getByText(name)).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByRole("listitem").style.overflowWrap).toBe("anywhere");
  });

  it("has a delete button with the icon, at touch size, styled from the tokens", async () => {
    const { button } = await renderItem();

    expect(button().textContent).toBe("Delete exercise");
    expectLeadingActionIcon(button(), "lucide-trash-2");
    expect(button().style.minHeight).toBe(`${sizing.touchTarget}px`);
    expect(button().style.backgroundColor).toBe(toRgb(colors.danger));
  });

  it("opens a dialog with Cancel focused and both buttons at touch size", async () => {
    const { user, button } = await renderItem();

    await user.click(button());

    expect((await screen.findByRole("dialog")).textContent).toContain(
      'Delete "Bench press"? This can\'t be undone. Past workouts in your history keep showing it.',
    );
    await act(async () => {});
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);
    for (const name of ["Delete", "Cancel"]) {
      expect(screen.getByRole("button", { name }).style.minHeight).toBe(
        `${sizing.touchTarget}px`,
      );
    }
  });

  it("closes on Escape, keeping the record and returning focus", async () => {
    const { db, user, button } = await renderItem();
    await user.click(button());
    const dialog = await screen.findByRole("dialog");

    // What a browser fires on Escape in a modal dialog (jsdom has none).
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(await db.exercises.count()).toBe(1);
  });

  it("has no detectable violations with the dialog open", async () => {
    const { user, button, container } = await renderItem();
    await user.click(button());
    await screen.findByRole("dialog");

    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no detectable violations with the blocked messages", async () => {
    const { user, button, container } = await renderItem(
      "Bench press",
      (db, id) => db.workouts.add(workoutRecord(fixtureId(), "Push day", [id])),
    );
    await user.click(button());
    await screen.findByRole("alert");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });
});
