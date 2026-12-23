import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { StorvaDatabase } from "@/lib/db/storvaDatabase";
import type { Exercise } from "@/lib/domain/exercise";
import { withAppShell } from "@/testing/appShellContext";
import {
  durationExercise,
  loadExercise,
  testDatabaseFactory,
} from "@/testing/exerciseFixtures";
import { expectNoIcon, expectRowIcon } from "@/testing/actionIcon";
import { hintTextStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";
import ExerciseList, { exerciseEditHref } from "./ExerciseList";

const databases = testDatabaseFactory("storva-exercise-list-test");

afterEach(async () => {
  vi.restoreAllMocks();
  await databases.dispose();
});

async function renderList(...exercises: Exercise[]) {
  const db = databases.open();
  await db.exercises.bulkAdd(exercises);
  const user = userEvent.setup();
  const view = render(withAppShell(<ExerciseList />, { db }));
  return { db, user, ...view };
}

/** Each row's visible text, in list order: name, then summary. */
async function rowTexts(): Promise<string[][]> {
  const list = await screen.findByRole("list");
  return within(list)
    .getAllByRole("link")
    .map((link) =>
      Array.from(link.children).map((part) => part.textContent ?? ""),
    );
}

async function rowNames(): Promise<string[]> {
  return (await rowTexts()).map(([name]) => name);
}

describe("ExerciseList", () => {
  it("shows Loading while the exercises are being read", () => {
    render(withAppShell(<ExerciseList />, { db: null }));

    expect(screen.getByRole("status").textContent).toBe("Loading...");
  });

  it("says there are no exercises yet when the library is empty (criterion 2)", async () => {
    await renderList();

    expect(await screen.findByText("No exercises yet.")).toBeTruthy();
    expect(
      screen.queryByRole("textbox", { name: "Filter exercises" }),
    ).toBeNull();
  });

  it("lists exercises A-Z ignoring case with their summaries (criterion 3)", async () => {
    await renderList(
      loadExercise("Squat", { loadKg: 20, reps: 1, restSec: 180 }),
      durationExercise("Running", { durationSec: 1800, restSec: 60 }),
      loadExercise("bench press", { loadKg: 12.5, reps: 10, restSec: 90 }),
    );

    expect(await rowTexts()).toEqual([
      ["bench press", "12.5 kg x 10 reps · rest 90s", "No muscle groups"],
      ["Running", "30:00 · rest 60s", "No muscle groups"],
      ["Squat", "20 kg x 1 rep · rest 180s", "No muscle groups"],
    ]);
  });

  it("links each row to that exercise's edit screen (criterion 3)", async () => {
    const bench = loadExercise("Bench press");
    await renderList(bench);

    const link = await screen.findByRole("link", { name: /Bench press/ });

    expect(link.getAttribute("href")).toBe(`/exercises/edit?id=${bench.id}`);
  });

  it("shows a name containing markup as plain text", async () => {
    await renderList(loadExercise("<b>Squat</b>"));

    const link = await screen.findByRole("link", { name: /Squat/ });

    expect(link.querySelector("b")).toBeNull();
    expect(link.textContent).toContain("<b>Squat</b>");
  });

  describe("filter (criterion 4)", () => {
    const library = () => [
      loadExercise("bench press"),
      durationExercise("Running"),
      loadExercise("Squat"),
      durationExercise("Café walk"),
      durationExercise("Cafe sprint"),
    ];

    it("keeps only names containing the typed text, ignoring case", async () => {
      const { user } = await renderList(...library());

      await user.type(
        await screen.findByRole("textbox", { name: "Filter exercises" }),
        "PRESS",
      );

      expect(await rowNames()).toEqual(["bench press"]);
    });

    it("ignores accents", async () => {
      const { user } = await renderList(...library());

      await user.type(
        await screen.findByRole("textbox", { name: "Filter exercises" }),
        "cafe",
      );

      expect(await rowNames()).toEqual(["Cafe sprint", "Café walk"]);
    });

    it("says nothing matches, quoting the text", async () => {
      const { user } = await renderList(...library());

      await user.type(
        await screen.findByRole("textbox", { name: "Filter exercises" }),
        "xyz",
      );

      expect(screen.getByRole("status").textContent).toBe(
        'No exercises match "xyz".',
      );
      expect(screen.queryByRole("list")).toBeNull();
    });

    it("quotes the text without its surrounding spaces when nothing matches", async () => {
      const { user } = await renderList(...library());

      await user.type(
        await screen.findByRole("textbox", { name: "Filter exercises" }),
        "  xyz  ",
      );

      expect(screen.getByRole("status").textContent).toBe(
        'No exercises match "xyz".',
      );
    });

    it("shows every exercise again when the filter is cleared", async () => {
      const { user } = await renderList(...library());
      const filter = await screen.findByRole("textbox", {
        name: "Filter exercises",
      });
      await user.type(filter, "xyz");

      await user.clear(filter);

      expect(await rowNames()).toHaveLength(5);
    });
  });

  describe("live updates", () => {
    async function addWhileShown(db: StorvaDatabase, exercise: Exercise) {
      await screen.findByRole("list");
      await db.exercises.add(exercise);
    }

    it("shows an exercise created after the list opened", async () => {
      const { db } = await renderList(loadExercise("Squat"));

      await addWhileShown(db, loadExercise("Bench press"));

      expect(await screen.findByText("Bench press")).toBeTruthy();
    });

    it("replaces the empty state when the first exercise is created", async () => {
      const { db } = await renderList();
      await screen.findByText("No exercises yet.");

      await db.exercises.add(loadExercise("Squat"));

      expect(await screen.findByText("Squat")).toBeTruthy();
      expect(screen.queryByText("No exercises yet.")).toBeNull();
    });

    it("drops a row when its exercise is deleted", async () => {
      const squat = loadExercise("Squat");
      const { db } = await renderList(squat, loadExercise("Bench press"));
      await screen.findByText("Squat");

      await db.exercises.delete(squat.id);

      await vi.waitFor(async () =>
        expect(await rowNames()).toEqual(["Bench press"]),
      );
    });
  });

  it("explains a failed read instead of showing an empty list", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    // Storage failing underneath (IndexedDB is the external boundary here).
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    render(withAppShell(<ExerciseList />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your exercises. Reload storva to try again.",
    );
  });

  describe("accessibility (criterion 21)", () => {
    it("has no detectable violations with rows and the filter", async () => {
      const { container } = await renderList(
        loadExercise("Bench press"),
        durationExercise("Running"),
      );
      await screen.findByRole("list");

      expect(await axe(container)).toHaveNoViolations();
    });

    it("has no detectable violations when the filter matches nothing", async () => {
      const { user, container } = await renderList(loadExercise("Squat"));
      await user.type(
        await screen.findByRole("textbox", { name: "Filter exercises" }),
        "xyz",
      );

      expect(await axe(container)).toHaveNoViolations();
    });
  });
});

describe("exerciseEditHref", () => {
  it("encodes characters that are not safe in a query string", () => {
    expect(exerciseEditHref("a&b c")).toBe("/exercises/edit?id=a%26b%20c");
  });
});

describe("ExerciseList row icons (ui-icons-actions-lists criterion 4)", () => {
  it("puts one dumbbell icon in accentExercises first on each row's name line", async () => {
    await renderList(loadExercise("Squat"), durationExercise("Running"));

    const links = within(await screen.findByRole("list")).getAllByRole("link");
    expect(links).toHaveLength(2);
    for (const link of links) {
      const nameLine = link.children[0] as HTMLElement;
      expectRowIcon(link, nameLine, "lucide-dumbbell", colors.accentExercises);
    }
  });

  it("keeps each row's name, summary, href and accessible name", async () => {
    const bench = loadExercise("Bench press", {
      loadKg: 12.5,
      reps: 10,
      restSec: 90,
    });
    await renderList(bench);

    const link = await screen.findByRole("link", {
      name: "Bench press 12.5 kg x 10 reps · rest 90s No muscle groups",
    });
    expect(link.textContent).toBe(
      "Bench press12.5 kg x 10 reps · rest 90sNo muscle groups",
    );
    expect(link.getAttribute("href")).toBe(`/exercises/edit?id=${bench.id}`);
    expect(await rowTexts()).toEqual([
      ["Bench press", "12.5 kg x 10 reps · rest 90s", "No muscle groups"],
    ]);
  });

  it("keeps the icon out of the summary line and the summary's style unchanged", async () => {
    await renderList(loadExercise("Squat"));

    const [link] = within(await screen.findByRole("list")).getAllByRole("link");
    const summary = link.children[1] as HTMLElement;
    expectNoIcon(summary);
    expect(summary.style.display).toBe("block");
    expect(summary.style.fontSize).toBe(`${hintTextStyle.fontSize}px`);
  });

  it("shows no list icon while loading, empty or failed (edge case)", async () => {
    const { container, unmount } = render(
      withAppShell(<ExerciseList />, { db: null }),
    );
    expectNoIcon(container);
    unmount();

    const empty = await renderList();
    await screen.findByText("No exercises yet.");
    expectNoIcon(empty.container);
    empty.unmount();

    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );
    const failed = render(withAppShell(<ExerciseList />, { db }));
    await screen.findByRole("alert");
    expectNoIcon(failed.container);
  });

  it("keeps a long unbroken name on the icon's line (edge case: narrow screens)", async () => {
    await renderList(loadExercise("X".repeat(60)));

    const [link] = within(await screen.findByRole("list")).getAllByRole("link");
    const nameLine = link.children[0] as HTMLElement;
    expect(nameLine.style.display).toBe("flex");
    expect(nameLine.textContent).toBe("X".repeat(60));
  });
});
