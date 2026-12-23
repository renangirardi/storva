import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { StorvaDatabase } from "@/lib/db/storvaDatabase";
import { withAppShell } from "@/testing/appShellContext";
import { loadExercise, testDatabaseFactory } from "@/testing/exerciseFixtures";
import {
  addRawExercises,
  withNullMeasurement,
} from "@/testing/unreadableExerciseFixtures";
import ExerciseList from "./ExerciseList";

// Feature: unreadable-exercise-list, criteria 2 and 3, on the real screen.
const DATABASE_NAME = "storva-exercise-list-unreadable-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const UNDONE =
  "This can't be undone. Past workouts in your history keep showing it.";
const ONLY = "Delete exercise that can't be read";
let otherWindow: StorvaDatabase | undefined;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  otherWindow?.close();
  otherWindow = undefined;
  await databases.dispose();
});

async function renderList(...records: object[]) {
  const db = databases.open();
  await addRawExercises(db, ...records);
  const user = userEvent.setup();
  const view = render(withAppShell(<ExerciseList />, { db }));
  return { db, user, ...view };
}

/** `Squat`, a null-measurement `Bench press` and one whose `name` is `{}`. */
function brokenLibrary() {
  const squat = loadExercise("Squat");
  const bench = withNullMeasurement(loadExercise("Bench press"));
  const unnamed = { ...loadExercise("Curl"), name: {} };
  return { squat, bench, unnamed };
}

function renderBroken() {
  const { squat, bench, unnamed } = brokenLibrary();
  return renderList(unnamed, squat, bench);
}

const button = (name: string) => screen.findByRole("button", { name });
const heading = () =>
  screen.getByRole("heading", { name: "Unreadable exercises" });
const filter = () => screen.getByRole("textbox", { name: "Filter exercises" });
const items = () =>
  within(
    screen.getByRole("region", { name: "Unreadable exercises" }),
  ).getAllByRole("listitem");

/** Confirms the open dialog, then waits for the focus move. */
async function confirmAndExpectFocus(
  user: ReturnType<typeof userEvent.setup>,
  target: () => HTMLElement,
) {
  await screen.findByRole("dialog");
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(document.activeElement).toBe(target()));
}

describe("the unreadable exercises on /exercises (criterion 2)", () => {
  it("shows them in their own section before the filter, named one first", async () => {
    await renderBroken();
    await button(`${ONLY}, 1 of 2`);

    expect(
      heading().compareDocumentPosition(filter()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const [first, second] = items();
    expect(within(first).getByText("Bench press")).toBeTruthy();
    expect(second.querySelectorAll(":scope > p")).toHaveLength(2);
    expect(await button(`${ONLY}, 2 of 2`)).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toContain("Squat");
  });

  it("is never hidden or matched by the filter", async () => {
    const { user } = await renderBroken();
    await button(`${ONLY}, 1 of 2`);

    await user.type(filter(), "bench");

    expect(screen.getByRole("status").textContent).toBe(
      'No exercises match "bench".',
    );
    expect(items()).toHaveLength(2);
  });

  it("shows No other exercises. and no filter with only an unreadable one", async () => {
    await renderList(withNullMeasurement(loadExercise("Bench press")));

    expect(await button(ONLY)).toBeTruthy();
    expect(screen.getByText("No other exercises.")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("No exercises yet.")).toBeNull();
  });

  it("has no detectable violations with the section, the filter and the rows", async () => {
    const { container } = await renderBroken();
    await button(`${ONLY}, 1 of 2`);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows a database error as a failed load, not as unreadable exercises", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    await db.exercises.add(loadExercise("Squat"));
    vi.spyOn(db.exercises, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    render(withAppShell(<ExerciseList />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load your exercises. Reload storva to try again.",
    );
    expect(screen.queryByText("Unreadable exercise")).toBeNull();
  });
});

describe("deleting an unreadable exercise (criterion 3)", () => {
  it("asks with the name, and Cancel deletes nothing and returns focus", async () => {
    const { db, user } = await renderBroken();
    const first = await button(`${ONLY}, 1 of 2`);

    await user.click(first);
    expect((await screen.findByRole("dialog")).textContent).toContain(
      `Delete "Bench press"? ${UNDONE}`,
    );
    await act(async () => {});
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);
    await user.click(cancel);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(first);
    expect(await db.exercises.count()).toBe(3);
  });

  it("deletes each in turn, moving focus to the heading then the filter", async () => {
    const { squat, bench, unnamed } = brokenLibrary();
    const { db, user } = await renderList(unnamed, squat, bench);

    await user.click(await button(`${ONLY}, 1 of 2`));
    await confirmAndExpectFocus(user, heading);
    expect(await db.exercises.toArray()).toEqual(
      expect.arrayContaining([squat, unnamed]),
    );
    expect(await db.exercises.count()).toBe(2);

    await user.click(await button(ONLY));
    expect((await screen.findByRole("dialog")).textContent).toContain(
      `Delete the exercise that can't be read? ${UNDONE}`,
    );
    await confirmAndExpectFocus(user, filter);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await db.exercises.toArray()).toEqual([squat]);
  });

  it("shows No exercises yet. with focus after deleting the only one", async () => {
    const { user } = await renderList(
      withNullMeasurement(loadExercise("Bench press")),
    );

    await user.click(await button(ONLY));

    await confirmAndExpectFocus(user, () =>
      screen.getByText("No exercises yet."),
    );
  });

  it('deletes the record under 5 and leaves the one under "5"', async () => {
    const base = loadExercise("Bench press");
    const five = { ...base, id: 5 };
    const text = { ...base, id: "5" };
    const { db, user } = await renderList(text, five);

    // Same name: primary-key order puts the number first.
    await user.click(await button(`${ONLY}, 1 of 2`));
    await confirmAndExpectFocus(user, heading);

    expect(await db.exercises.toArray()).toEqual([text]);
  });

  it("deletes once for a double tap on Delete", async () => {
    const { db, user } = await renderBroken();
    await user.click(await button(`${ONLY}, 1 of 2`));
    await screen.findByRole("dialog");
    const remove = vi.spyOn(db.exercises, "delete");
    const confirm = screen.getByRole("button", { name: "Delete" });

    act(() => {
      confirm.click();
      confirm.click();
    });

    await waitFor(() => expect(items()).toHaveLength(1));
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe("changes from another window (edge case)", () => {
  function connect() {
    otherWindow = new StorvaDatabase({ name: DATABASE_NAME });
    return otherWindow;
  }

  it("follows a record that is damaged, repaired and deleted elsewhere", async () => {
    const squat = loadExercise("Squat");
    await renderList(squat);
    await screen.findByRole("link", { name: /Squat/ });
    const other = connect();

    await other.table("exercises").put(withNullMeasurement(squat));
    expect(await button(ONLY)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();

    await other.exercises.put(squat);
    expect(await screen.findByRole("link", { name: /Squat/ })).toBeTruthy();
    expect(screen.queryByRole("region")).toBeNull();

    await other.exercises.delete(squat.id);
    expect(await screen.findByText("No exercises yet.")).toBeTruthy();
  });

  it("does not take focus when the delete was made elsewhere", async () => {
    const bench = loadExercise("Bench press");
    await renderList(withNullMeasurement(bench));
    await button(ONLY);

    await connect().exercises.delete(bench.id);

    await screen.findByText("No exercises yet.");
    await act(async () => {});
    expect(document.activeElement).toBe(document.body);
  });
});
