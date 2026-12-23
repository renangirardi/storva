import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  durationExercise,
  fixtureId,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { toRgb } from "@/testing/colors";
import { colors } from "@/styles/tokens";
import WorkoutList from "./WorkoutList";

// Feature: workouts-exercise-badges. Each `/workouts` row shows its exercise
// count, then one outlined badge per exercise in workout order.
const databases = testDatabaseFactory("storva-workout-list-badges-test");
const UNKNOWN_ID = "00000000-0000-4000-8000-0000000000ff";

afterEach(async () => {
  await databases.dispose();
});

async function seeded() {
  const db = databases.open();
  const bench = loadExercise("Bench press");
  const squat = loadExercise("Squat");
  const running = durationExercise("Running");
  await db.exercises.bulkAdd([bench, squat, running]);
  return { db, bench, squat, running };
}

async function rowLinks(): Promise<HTMLElement[]> {
  return within(await screen.findByRole("list")).getAllByRole("link");
}

function unreadableSection(): Promise<HTMLElement> {
  return screen.findByRole("region", { name: "Unreadable workouts" });
}

/** The row's count line: the second `span` in its link. */
function countLine(link: HTMLElement): HTMLElement {
  return link.querySelectorAll("span")[1];
}

/** The row's badge group: the `span` after the count line. */
function badgeGroup(link: HTMLElement): HTMLElement {
  return link.querySelectorAll("span")[2];
}

function badges(link: HTMLElement): HTMLElement[] {
  return Array.from(badgeGroup(link).children) as HTMLElement[];
}

function texts(elements: readonly HTMLElement[]): (string | null)[] {
  return elements.map((element) => element.textContent);
}

async function renderOne(name: string, exerciseIds: readonly string[]) {
  const seed = await seeded();
  const workout = storedWorkout(name, exerciseIds);
  await seed.db.workouts.add(workout);
  const { container } = render(withAppShell(<WorkoutList />, { db: seed.db }));
  const [link] = await rowLinks();
  return { ...seed, workout, link, container };
}

describe("WorkoutList badges: row content and order (criterion 1)", () => {
  it("shows each row's count, then its badges in workout order", async () => {
    const { db, bench, squat, running } = await seeded();
    await db.workouts.bulkAdd([
      storedWorkout("push day", [bench.id, squat.id, running.id]),
      storedWorkout("Legs", [squat.id]),
      storedWorkout("Full body", [running.id, bench.id], {
        plannedSets: [7, 9],
      }),
    ]);

    render(withAppShell(<WorkoutList />, { db }));

    const links = await rowLinks();
    expect(links.map((link) => countLine(link).textContent)).toEqual([
      "2 exercises",
      "1 exercise",
      "3 exercises",
    ]);
    expect(links.map((link) => texts(badges(link)))).toEqual([
      ["Running", "Bench press"],
      ["Squat"],
      ["Bench press", "Squat", "Running"],
    ]);
  });

  it("shows no summary separator and no planned sets in a row's visible text", async () => {
    const { db, bench, running } = await seeded();
    await db.workouts.add(
      storedWorkout("Full body", [running.id, bench.id], {
        plannedSets: [7, 9],
      }),
    );

    render(withAppShell(<WorkoutList />, { db }));

    const [link] = await rowLinks();
    expect(link.textContent).toBe("Full body2 exercisesRunningBench press");
    expect(link.textContent).not.toMatch(/[·79]/);
  });

  it("shows every badge for a 30-item workout, with no more text (boundary)", async () => {
    const { db } = await seeded();
    const exercises = Array.from({ length: 30 }, (_, index) =>
      loadExercise(`Exercise ${String(index + 1).padStart(2, "0")}`),
    );
    await db.exercises.bulkAdd(exercises);
    await db.workouts.add(
      storedWorkout(
        "Big day",
        exercises.map((exercise) => exercise.id),
      ),
    );

    render(withAppShell(<WorkoutList />, { db }));

    const [link] = await rowLinks();
    expect(countLine(link).textContent).toBe("30 exercises");
    expect(texts(badges(link))).toEqual(exercises.map(({ name }) => name));
    expect(link.textContent).not.toMatch(/more/i);
  });

  it("updates a badge when its exercise is renamed, with no reload", async () => {
    const { db, squat } = await seeded();
    await db.workouts.add(storedWorkout("Legs", [squat.id]));
    render(withAppShell(<WorkoutList />, { db }));
    expect(texts(badges((await rowLinks())[0]))).toEqual(["Squat"]);

    await db.exercises.update(squat.id, { name: "Back squat" });

    await waitFor(async () =>
      expect(texts(badges((await rowLinks())[0]))).toEqual(["Back squat"]),
    );
  });

  it("lists a workout with an exercise twice as unreadable, with its name", async () => {
    const { db, squat } = await seeded();
    await db.workouts.add(storedWorkout("Odd", [squat.id, squat.id]));
    render(withAppShell(<WorkoutList />, { db }));

    const section = await unreadableSection();

    expect(within(section).getByText("Odd")).toBeTruthy();
    expect(within(section).queryByRole("link")).toBeNull();
  });

  it("lists a workout with 0 items as unreadable, with its name", async () => {
    const { db } = await seeded();
    await db.workouts.add(storedWorkout("Empty", []));
    render(withAppShell(<WorkoutList />, { db }));

    const section = await unreadableSection();

    expect(within(section).getByText("Empty")).toBeTruthy();
    expect(within(section).queryByRole("link")).toBeNull();
  });
});

describe("WorkoutList badges: look (criterion 2)", () => {
  it("draws each exercise badge with a solid borderStrong outline and text colour", async () => {
    const seed = await seeded();
    const { link } = await renderOne("Legs", [seed.squat.id, seed.bench.id]);

    for (const badge of badges(link)) {
      expect(badge.style.borderWidth).toBe("1px");
      expect(badge.style.borderStyle).toBe("solid");
      expect(badge.style.borderColor).toBe(toRgb(colors.borderStrong));
      expect(badge.style.color).toBe(toRgb(colors.text));
    }
  });

  it("lays the badge group out as a wrapping flex row", async () => {
    const seed = await seeded();
    const { link } = await renderOne("Legs", [seed.squat.id]);

    expect(badgeGroup(link).style.display).toBe("flex");
    expect(badgeGroup(link).style.flexWrap).toBe("wrap");
  });

  it("keeps a 60-character unbroken name inside the row, wrapping (edge case)", async () => {
    const db = databases.open();
    const long = loadExercise("X".repeat(60));
    await db.exercises.add(long);
    await db.workouts.add(storedWorkout("Legs", [long.id]));

    render(withAppShell(<WorkoutList />, { db }));

    const [badge] = badges((await rowLinks())[0]);
    expect(badge.textContent).toBe("X".repeat(60));
    expect(badge.style.maxWidth).toBe("100%");
    expect(badge.style.boxSizing).toBe("border-box");
    expect(badge.style.overflowWrap).toBe("anywhere");
  });
});

describe("WorkoutList badges: missing exercise (criterion 3)", () => {
  it("shows Missing exercise as text with a dashed outline and muted text", async () => {
    const seed = await seeded();
    const { link } = await renderOne("Legs", [seed.bench.id, UNKNOWN_ID]);

    const [present, missing] = badges(link);
    expect(texts([present, missing])).toEqual([
      "Bench press",
      "Missing exercise",
    ]);
    expect(missing.style.borderStyle).toBe("dashed");
    expect(missing.style.color).toBe(toRgb(colors.textMuted));
    expect(present.style.borderStyle).toBe("solid");
    expect(present.style.color).toBe(toRgb(colors.text));
  });

  it("gives a missing badge the same border colour, so colour is not the cue", async () => {
    const seed = await seeded();
    const { link } = await renderOne("Legs", [seed.bench.id, UNKNOWN_ID]);

    const [present, missing] = badges(link);
    expect(missing.style.borderColor).toBe(toRgb(colors.borderStrong));
    expect(missing.style.borderColor).toBe(present.style.borderColor);
  });

  it("gives each of several missing exercises its own badge in its place (edge case)", async () => {
    const seed = await seeded();
    const { link } = await renderOne("Legs", [
      UNKNOWN_ID,
      seed.squat.id,
      fixtureId(),
    ]);

    expect(texts(badges(link))).toEqual([
      "Missing exercise",
      "Squat",
      "Missing exercise",
    ]);
  });
});

describe("WorkoutList badges: not interactive, name unchanged (criterion 4)", () => {
  it("keeps the accessible name and href of a Legs row", async () => {
    const seed = await seeded();
    const { workout } = await renderOne("Legs", [seed.squat.id]);

    const link = screen.getByRole("link", { name: "Legs 1 exercise · Squat" });
    expect(link.getAttribute("href")).toBe(`/workouts/edit?id=${workout.id}`);
  });

  it("names a row with a missing exercise as the summary did", async () => {
    const seed = await seeded();
    await renderOne("Legs", [seed.bench.id, UNKNOWN_ID]);

    expect(
      screen.getByRole("link", {
        name: "Legs 2 exercises · Bench press, Missing exercise",
      }),
    ).toBeTruthy();
  });

  it("keeps a name with markup as plain text in the accessible name (edge case)", async () => {
    const seed = await seeded();
    const { link } = await renderOne("<b>Legs</b>", [seed.squat.id]);

    expect(link.getAttribute("aria-label")).toBe(
      "<b>Legs</b> 1 exercise · Squat",
    );
    expect(link.querySelector("b")).toBeNull();
  });

  it("puts no button, link, tabindex, list role or icon among the badges", async () => {
    const seed = await seeded();
    const { link } = await renderOne("Legs", [seed.squat.id, UNKNOWN_ID]);

    expect(within(link).queryAllByRole("button")).toEqual([]);
    expect(link.querySelectorAll("a")).toHaveLength(0);
    expect(link.querySelectorAll("[tabindex]")).toHaveLength(0);
    expect(within(link).queryAllByRole("list")).toEqual([]);
    expect(within(link).queryAllByRole("listitem")).toEqual([]);
    expect(badgeGroup(link).querySelectorAll("svg")).toHaveLength(0);
    expect(badgeGroup(link).querySelectorAll("[role]")).toHaveLength(0);
  });

  it("has no detectable accessibility violations with badges and a missing one", async () => {
    const seed = await seeded();
    const { container } = await renderOne("Legs", [seed.squat.id, UNKNOWN_ID]);

    expect(await axe(container)).toHaveNoViolations();
  });
});
