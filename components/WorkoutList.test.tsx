import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { storedWorkout } from "@/testing/workoutFixtures";
import { expectNoIcon, expectRowIcon } from "@/testing/actionIcon";
import { colors } from "@/styles/tokens";
import WorkoutList from "./WorkoutList";

const databases = testDatabaseFactory("storva-workout-list-test");

afterEach(async () => {
  vi.restoreAllMocks();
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

async function rows() {
  const list = await screen.findByRole("list");
  return within(list)
    .getAllByRole("link")
    .map((link) => [
      link.querySelectorAll("span")[0].textContent,
      link.querySelectorAll("span")[1].textContent,
    ]);
}

/** Each row's badge texts, in order: the spans in the row's badge group. */
async function badgeRows() {
  const list = await screen.findByRole("list");
  return within(list)
    .getAllByRole("link")
    .map((link) =>
      Array.from(
        link.querySelectorAll("span")[2].children,
        (badge) => badge.textContent,
      ),
    );
}

// workouts-exercise-badges criterion 6 (Authorised test changes): "This
// feature changes, for `/workouts` only, the summary line set by
// `workout-management` scope item 3 and criteria 3, 4 and 20, and the row
// `textContent` pinned by `ui-icons-actions-lists` criterion 4. The row's
// accessible name is not changed." The four tests citing it below change only
// as that criterion lists.

describe("WorkoutList", () => {
  it("says No workouts yet. with no workouts (criterion 2)", async () => {
    const { db } = await seeded();

    render(withAppShell(<WorkoutList />, { db }));

    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
  });

  // workouts-exercise-badges criterion 6: the expected second values "become
  // `"2 exercises"`, `"1 exercise"` and `"3 exercises"`; badge assertions may
  // be added".
  it("sorts A-Z and summarises each workout in order (criterion 3)", async () => {
    const { db, bench, squat, running } = await seeded();
    await db.workouts.bulkAdd([
      storedWorkout("push day", [bench.id, squat.id, running.id]),
      storedWorkout("Legs", [squat.id]),
      storedWorkout("Full body", [running.id, bench.id], {
        plannedSets: [7, 9],
      }),
    ]);

    render(withAppShell(<WorkoutList />, { db }));

    expect(await rows()).toEqual([
      ["Full body", "2 exercises"],
      ["Legs", "1 exercise"],
      ["push day", "3 exercises"],
    ]);
    expect(await badgeRows()).toEqual([
      ["Running", "Bench press"],
      ["Squat"],
      ["Bench press", "Squat", "Running"],
    ]);
  });

  it("links each row to its edit screen (criterion 3)", async () => {
    const { db, bench } = await seeded();
    const legs = storedWorkout("Legs", [bench.id]);
    await db.workouts.add(legs);

    render(withAppShell(<WorkoutList />, { db }));

    expect(
      (await screen.findByRole("link", { name: /^Legs/ })).getAttribute("href"),
    ).toBe(`/workouts/edit?id=${legs.id}`);
  });

  // workouts-exercise-badges criterion 6: the two `findByText` calls "become
  // checks of the badges `Squat` then `Back squat`, `Bench press`".
  it("follows an exercise rename with no reload (criterion 4)", async () => {
    const { db, bench, squat } = await seeded();
    await db.workouts.add(storedWorkout("Legs", [squat.id, bench.id]));
    render(withAppShell(<WorkoutList />, { db }));
    expect(await badgeRows()).toEqual([["Squat", "Bench press"]]);

    await db.exercises.update(squat.id, { name: "Back squat" });

    await waitFor(async () =>
      expect(await badgeRows()).toEqual([["Back squat", "Bench press"]]),
    );
  });

  // workouts-exercise-badges criterion 6: the `findByText` "becomes a check of
  // the badges `Bench press`, `Missing exercise`".
  it("shows Missing exercise for a deleted exercise (criterion 20)", async () => {
    const { db, bench } = await seeded();
    await db.workouts.add(
      storedWorkout("Legs", [bench.id, "00000000-0000-4000-8000-0000000000ff"]),
    );

    render(withAppShell(<WorkoutList />, { db }));

    expect(await badgeRows()).toEqual([["Bench press", "Missing exercise"]]);
  });

  it("drops a row deleted elsewhere", async () => {
    const { db, bench } = await seeded();
    const legs = storedWorkout("Legs", [bench.id]);
    await db.workouts.add(legs);
    render(withAppShell(<WorkoutList />, { db }));
    await screen.findByRole("link", { name: /^Legs/ });

    await db.workouts.delete(legs.id);

    expect(await screen.findByText("No workouts yet.")).toBeTruthy();
  });

  it("shows a workout renamed elsewhere, re-sorted", async () => {
    const { db, bench } = await seeded();
    const legs = storedWorkout("Legs", [bench.id]);
    await db.workouts.bulkAdd([legs, storedWorkout("Push day", [bench.id])]);
    render(withAppShell(<WorkoutList />, { db }));
    await screen.findByRole("link", { name: /^Legs/ });

    await db.workouts.update(legs.id, { name: "Upper body" });

    await waitFor(async () =>
      expect((await rows()).map(([name]) => name)).toEqual([
        "Push day",
        "Upper body",
      ]),
    );
  });

  it("shows a workout name with markup as plain text", async () => {
    const { db, bench } = await seeded();
    await db.workouts.add(storedWorkout("<b>Legs</b>", [bench.id]));

    render(withAppShell(<WorkoutList />, { db }));

    const link = await screen.findByRole("link", { name: /Legs/ });
    expect(link.querySelector("b")).toBeNull();
    expect(link.textContent).toContain("<b>Legs</b>");
  });

  it("says Loading... before the database is open", () => {
    render(withAppShell(<WorkoutList />));

    expect(screen.getByRole("status").textContent).toBe("Loading...");
  });

  it("shows the load failure message when the query fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    // Storage failing underneath (IndexedDB is the external boundary here).
    vi.spyOn(db.workouts, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    render(withAppShell(<WorkoutList />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your workouts. Reload storva to try again.",
    );
  });

  it("has no detectable accessibility violations (criterion 23)", async () => {
    const { db, bench } = await seeded();
    await db.workouts.add(storedWorkout("Legs", [bench.id]));

    const { container } = render(withAppShell(<WorkoutList />, { db }));
    await screen.findByRole("list");

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("WorkoutList row icons (ui-icons-actions-lists criterion 4)", () => {
  it("puts one clipboard-list icon in accentWorkouts first on each row's name line", async () => {
    const { db, bench, squat } = await seeded();
    await db.workouts.bulkAdd([
      storedWorkout("Legs", [squat.id]),
      storedWorkout("Push day", [bench.id]),
    ]);

    render(withAppShell(<WorkoutList />, { db }));

    const links = within(await screen.findByRole("list")).getAllByRole("link");
    expect(links).toHaveLength(2);
    for (const link of links) {
      const nameLine = link.querySelectorAll("span")[0];
      expectRowIcon(
        link,
        nameLine,
        "lucide-clipboard-list",
        colors.accentWorkouts,
      );
    }
  });

  // workouts-exercise-badges criterion 6: `link.textContent`'s expected value
  // "becomes `"Legs1 exerciseSquat"`" and the `rows()` expectation "becomes
  // `[["Legs", "1 exercise"]]`". Accessible name and `href` stay unchanged.
  it("keeps each row's name, summary, href and accessible name", async () => {
    const { db, squat } = await seeded();
    const legs = storedWorkout("Legs", [squat.id]);
    await db.workouts.add(legs);

    render(withAppShell(<WorkoutList />, { db }));

    const link = await screen.findByRole("link", {
      name: "Legs 1 exercise · Squat",
    });
    expect(link.textContent).toBe("Legs1 exerciseSquat");
    expect(link.getAttribute("href")).toBe(`/workouts/edit?id=${legs.id}`);
    expect(await rows()).toEqual([["Legs", "1 exercise"]]);
  });

  it("keeps the icon off the summary line, which workouts-exercise-badges owns", async () => {
    const { db, squat } = await seeded();
    await db.workouts.add(storedWorkout("Legs", [squat.id]));

    render(withAppShell(<WorkoutList />, { db }));

    const [link] = within(await screen.findByRole("list")).getAllByRole("link");
    const summary = link.querySelectorAll("span")[1];
    expectNoIcon(summary);
    expect(summary.style.display).toBe("block");
  });

  it("shows no list icon while loading, empty or failed (edge case)", async () => {
    const loading = render(withAppShell(<WorkoutList />));
    expectNoIcon(loading.container);
    loading.unmount();

    const { db } = await seeded();
    const empty = render(withAppShell(<WorkoutList />, { db }));
    await screen.findByText("No workouts yet.");
    expectNoIcon(empty.container);
    empty.unmount();

    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(db.workouts, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );
    const failed = render(withAppShell(<WorkoutList />, { db }));
    await screen.findByRole("alert");
    expectNoIcon(failed.container);
  });

  it("keeps a wrapping name beside the icon on the same line element (edge case: narrow screens)", async () => {
    const { db, squat } = await seeded();
    const long = "Very long workout name ".repeat(3).slice(0, 60);
    await db.workouts.add(storedWorkout(long, [squat.id]));

    render(withAppShell(<WorkoutList />, { db }));

    const [link] = within(await screen.findByRole("list")).getAllByRole("link");
    const nameLine = link.querySelectorAll("span")[0];
    expect(nameLine.style.display).toBe("flex");
    expect(nameLine.style.overflowWrap).toBe("anywhere");
    expect(nameLine.textContent).toBe(long);
  });
});
