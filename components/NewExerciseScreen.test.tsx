import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import {
  loadExercise,
  testDatabaseFactory,
  UUID_PATTERN,
} from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { putRawRecord } from "@/testing/rawIndexedDb";
import NewExerciseScreen from "./NewExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const DATABASE_NAME = "storva-new-exercise-test";
const databases = testDatabaseFactory(DATABASE_NAME);
const NOW = new Date("2026-03-04T05:06:07.000Z");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

function field(name: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name });
}

async function renderScreen(...existing: ReturnType<typeof loadExercise>[]) {
  const db = databases.open(() => NOW);
  await db.exercises.bulkAdd(existing);
  const user = userEvent.setup();
  render(withAppShell(<NewExerciseScreen />, { db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { db, user };
}

describe("NewExerciseScreen", () => {
  it("renders nothing until the database is open", () => {
    const { container } = render(
      withAppShell(<NewExerciseScreen />, { db: null }),
    );

    expect(container.innerHTML).toBe("");
  });

  it("stores a load-based exercise in the architecture 4.3 shape and returns to the list (criterion 5)", async () => {
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "Bench press");
    await user.type(field("Default load (kg)"), "10");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    const [stored] = await db.exercises.toArray();
    expect(stored).toEqual({
      id: expect.stringMatching(UUID_PATTERN),
      name: "Bench press",
      measurement: { kind: "load", defaultLoadKg: 10, defaultReps: 10 },
      defaultRestSec: 90,
      muscleGroupIds: [expect.stringMatching(UUID_PATTERN)],
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    });
  });

  it("stores a duration-based exercise with no load or reps field (criterion 6)", async () => {
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "Running");
    await user.type(field("Default load (kg)"), "20");
    await user.click(screen.getByRole("radio", { name: "Duration (time)" }));
    await user.type(field("Minutes"), "30");
    await user.type(field("Seconds"), "0");
    await user.clear(field("Rest (seconds)"));
    await user.type(field("Rest (seconds)"), "60");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    const [stored] = await db.exercises.toArray();
    expect(stored.measurement).toEqual({
      kind: "duration",
      defaultDurationSec: 1800,
    });
    expect(stored.defaultRestSec).toBe(60);
  });

  it("saves a load typed with a decimal comma as 12.5 (criterion 8)", async () => {
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "Bench press");
    await user.type(field("Default load (kg)"), "12,5");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalled());
    expect((await db.exercises.toArray())[0].measurement).toMatchObject({
      defaultLoadKg: 12.5,
    });
  });

  it("saves the name with its whitespace normalised (criterion 10)", async () => {
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "  Bench   press  ");
    await user.type(field("Default load (kg)"), "10");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalled());
    expect((await db.exercises.toArray())[0].name).toBe("Bench press");
  });

  it("refuses a duplicate name, writes nothing and stays on the form (criterion 11)", async () => {
    const bench = loadExercise("Bench press");
    const { db, user } = await renderScreen(bench);
    await user.type(field("Name"), "BENCH PRESS");
    await user.type(field("Default load (kg)"), "10");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "An exercise with this name already exists.",
    );
    expect(await db.exercises.toArray()).toEqual([bench]);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("writes nothing for an invalid form (criterion 11)", async () => {
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "Bench press");
    await user.type(field("Default load (kg)"), "10.1");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Load must be in steps of 0.25 kg.",
    );
    expect(await db.exercises.count()).toBe(0);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("refuses a name created in another window that this one has not seen yet, and writes nothing", async () => {
    const { db, user } = await renderScreen();
    // A raw write bypasses Dexie's change tracking, so this window's live
    // list stays stale, like before another window's notification arrives.
    const bench = loadExercise("Bench press");
    await putRawRecord(DATABASE_NAME, "exercises", { ...bench });
    await user.type(field("Name"), "bench press");
    await user.type(field("Default load (kg)"), "10");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "An exercise with this name already exists.",
    );
    expect(await db.exercises.toArray()).toEqual([bench]);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("creates only one record for a double tap on Save", async () => {
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "Bench press");
    await user.type(field("Default load (kg)"), "10");

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.dblClick(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalled());
    expect(await db.exercises.count()).toBe(1);
  });

  it("keeps the form filled and offers a retry when the write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db, user } = await renderScreen();
    await user.type(field("Name"), "Bench press");
    await user.type(field("Default load (kg)"), "10");
    db.close();

    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't save the exercise. Try again.",
    );
    expect(field("Name").value).toBe("Bench press");
    expect(routerPush).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
