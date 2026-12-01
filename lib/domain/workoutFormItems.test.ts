import { describe, expect, it } from "vitest";
import { fixtureId } from "@/testing/exerciseFixtures";
import { formItem } from "@/testing/workoutFixtures";
import {
  addWorkoutItem,
  canAddWorkoutItem,
  focusIndexAfterRemoval,
  moveAnnouncement,
  moveWorkoutItem,
  pickerOptionState,
  removeWorkoutItem,
  setPlannedSetsText,
} from "./workoutFormItems";

function itemsFor(count: number) {
  return Array.from({ length: count }, () => formItem(fixtureId()));
}

describe("addWorkoutItem", () => {
  it("appends the exercise with a new id and Sets 3", () => {
    const existing = [formItem("ex-a")];

    const items = addWorkoutItem(existing, "ex-b", () => "new-id");

    expect(items).toEqual([
      existing[0],
      { id: "new-id", exerciseId: "ex-b", plannedSets: "3" },
    ]);
  });

  it("adds nothing when the exercise is already in the workout", () => {
    const existing = [formItem("ex-a")];

    expect(addWorkoutItem(existing, "ex-a", () => "new-id")).toBe(existing);
  });

  it("adds nothing at 30 items", () => {
    const existing = itemsFor(30);

    expect(addWorkoutItem(existing, "ex-new", () => "new-id")).toBe(existing);
  });

  it("gives a re-added exercise a new id and Sets back at 3", () => {
    const original = formItem("ex-a", "5", "old-id");
    const removed = removeWorkoutItem([original], "old-id");

    expect(addWorkoutItem(removed, "ex-a", () => "new-id")).toEqual([
      { id: "new-id", exerciseId: "ex-a", plannedSets: "3" },
    ]);
  });
});

describe("removeWorkoutItem", () => {
  it("removes only the given row", () => {
    const [a, b, c] = itemsFor(3);

    expect(removeWorkoutItem([a, b, c], b.id)).toEqual([a, c]);
  });

  it("changes nothing for an unknown id", () => {
    const items = itemsFor(2);

    expect(removeWorkoutItem(items, "unknown")).toEqual(items);
  });
});

describe("moveWorkoutItem (criterion 7)", () => {
  it("moves C up, giving A, C, B with ids and Sets kept", () => {
    const a = formItem("ex-a", "3");
    const b = formItem("ex-b", "4");
    const c = formItem("ex-c", "5");

    expect(moveWorkoutItem([a, b, c], c.id, -1)).toEqual([a, c, b]);
  });

  it("moves A down", () => {
    const [a, b, c] = itemsFor(3);

    expect(moveWorkoutItem([a, b, c], a.id, 1)).toEqual([b, a, c]);
  });

  it("does not move the first row up", () => {
    const items = itemsFor(3);

    expect(moveWorkoutItem(items, items[0].id, -1)).toBe(items);
  });

  it("does not move the last row down", () => {
    const items = itemsFor(3);

    expect(moveWorkoutItem(items, items[2].id, 1)).toBe(items);
  });

  it("does not move the only row", () => {
    const items = itemsFor(1);

    expect(moveWorkoutItem(items, items[0].id, 1)).toBe(items);
  });

  it("ignores an unknown id", () => {
    const items = itemsFor(2);

    expect(moveWorkoutItem(items, "unknown", 1)).toBe(items);
  });

  it("carries an invalid Sets text with the row", () => {
    const a = formItem("ex-a", "abc");
    const b = formItem("ex-b");

    expect(moveWorkoutItem([a, b], a.id, 1)[1].plannedSets).toBe("abc");
  });
});

describe("setPlannedSetsText", () => {
  it("changes only the given row's text", () => {
    const [a, b] = itemsFor(2);

    expect(setPlannedSetsText([a, b], b.id, "12")).toEqual([
      a,
      { ...b, plannedSets: "12" },
    ]);
  });
});

describe("focusIndexAfterRemoval", () => {
  it("goes to the next row", () => {
    expect(focusIndexAfterRemoval(2, 0)).toBe(0);
  });

  it("goes to the previous row when the last one was removed", () => {
    expect(focusIndexAfterRemoval(2, 2)).toBe(1);
  });

  it("is null when the list is now empty", () => {
    expect(focusIndexAfterRemoval(0, 0)).toBeNull();
  });
});

describe("moveAnnouncement", () => {
  it("names the exercise and its new position (criterion 7)", () => {
    expect(moveAnnouncement("C", 2, 3)).toBe("C moved to position 2 of 3.");
  });
});

describe("pickerOptionState", () => {
  it("is added for an exercise already in the workout", () => {
    expect(pickerOptionState([formItem("ex-a")], "ex-a")).toBe("added");
  });

  it("is available for a new exercise under the limit", () => {
    expect(pickerOptionState([formItem("ex-a")], "ex-b")).toBe("available");
  });

  it("is at-limit for a new exercise once there are 30", () => {
    expect(pickerOptionState(itemsFor(30), "ex-new")).toBe("at-limit");
  });

  it("stays added at the limit", () => {
    const items = itemsFor(30);

    expect(pickerOptionState(items, items[0].exerciseId)).toBe("added");
  });
});

describe("canAddWorkoutItem", () => {
  it("is true at 29 items", () => {
    expect(canAddWorkoutItem(itemsFor(29))).toBe(true);
  });

  it("is false at 30 items (criterion 14)", () => {
    expect(canAddWorkoutItem(itemsFor(30))).toBe(false);
  });
});
