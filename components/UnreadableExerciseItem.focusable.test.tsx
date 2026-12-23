import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  renderEditScreen,
  unreadableState,
} from "@/testing/editExerciseHarness";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import UnreadableExercisesSection from "./UnreadableExercisesSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-exercise-editing, scope item 9 and Out of scope: only the
// edit screen sends focus to the label; `/exercises` is left as it was.
const databases = testDatabaseFactory("storva-unreadable-label-focus-test");

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

describe("the Unreadable exercise label", () => {
  it("has no tabindex in the /exercises section", () => {
    render(
      <UnreadableExercisesSection
        db={databases.open()}
        exercises={[{ key: "bench", name: "Bench press" }]}
        headingId="heading"
        onGone={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Unreadable exercise").getAttribute("tabindex"),
    ).toBeNull();
  });

  it('has tabindex="-1" on the edit screen', async () => {
    const db = databases.open();
    const bench = loadExercise("Bench press");
    await addRawExercises(db, withNullMeasurement(bench));
    renderEditScreen(db, `id=${bench.id}`);

    const label = await unreadableState();

    expect(label.getAttribute("tabindex")).toBe("-1");
  });
});
