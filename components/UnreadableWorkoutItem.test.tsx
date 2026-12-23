import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import UnreadableWorkoutItem from "./UnreadableWorkoutItem";

// The delete flow on screen is in WorkoutList.unreadable-*.test.tsx.
const databases = testDatabaseFactory("storva-unreadable-workout-item-test");
const LABEL = "Delete workout that can't be read, 1 of 2";

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

function renderItem(name: string | undefined) {
  const db = databases.open();
  render(
    <ul>
      <UnreadableWorkoutItem
        db={db}
        workout={{ key: "w1", name }}
        deleteLabel={LABEL}
        onGone={() => {}}
      />
    </ul>,
  );
  return db;
}

const paragraphs = () =>
  [...screen.getByRole("listitem").querySelectorAll(":scope > p")].map(
    (p) => p.textContent,
  );
const TITLE = "Unreadable workout";
const EXPLANATION =
  "storva can't read this workout, so it can't be edited or started. Nothing has been deleted.";

describe("UnreadableWorkoutItem", () => {
  it.each([
    ["with its name", "Push day", [TITLE, "Push day", EXPLANATION]],
    ["without a name", undefined, [TITLE, EXPLANATION]],
  ])("shows a workout %s and no link", (_label, name, texts) => {
    renderItem(name);

    expect(paragraphs()).toEqual(texts);
    expect(screen.getByRole("button", { name: LABEL }).textContent).toContain(
      "Delete workout",
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows why it can't be deleted in an alert", async () => {
    const db = renderItem("Push day");
    await db.workoutSessions.add({
      id: "s",
      status: "in-progress",
      workoutId: "w1",
    } as never);

    await userEvent.click(screen.getByRole("button", { name: LABEL }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "This workout is in progress. Finish or discard it first.",
    );
  });
});
