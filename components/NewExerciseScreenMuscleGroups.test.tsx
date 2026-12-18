import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { sizing } from "@/styles/tokens";
import { withAppShell } from "@/testing/appShellContext";
import { seededGroupId, testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import NewExerciseScreen from "./NewExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-new-exercise-groups-test");
const NOW = new Date("2026-12-18T10:00:00.000Z");

afterEach(async () => {
  resetNavigation();
  await databases.dispose();
});

async function renderScreen(
  prepare?: (db: Awaited<ReturnType<typeof open>>) => Promise<void>,
) {
  const db = open();
  await db.open();
  await prepare?.(db);
  const user = userEvent.setup();
  const view = render(withAppShell(<NewExerciseScreen />, { db }));
  await screen.findByRole("textbox", { name: "Name" });
  return { db, user, ...view };
}

function open() {
  return databases.open(() => NOW);
}

function boxes(): HTMLInputElement[] {
  return within(
    screen.getByRole("group", { name: "Muscle groups" }),
  ).queryAllByRole<HTMLInputElement>("checkbox");
}

async function fillBench(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Bench press");
  await user.type(
    screen.getByRole("textbox", { name: "Default load (kg)" }),
    "10",
  );
}

describe("NewExerciseScreen muscle groups (exercise-muscle-groups, criterion 2)", () => {
  it("lists the eleven groups A-Z, none checked, after Rest (seconds)", async () => {
    await renderScreen();

    const names = boxes().map((box) => box.labels?.[0]?.textContent);
    expect(names[0]).toBe("Abdômen (Core)");
    expect(names[names.length - 1]).toBe("Tríceps");
    expect(names).toHaveLength(11);
    expect(boxes().some((box) => box.checked)).toBe(false);
    const rest = screen.getByRole("textbox", { name: "Rest (seconds)" });
    expect(
      rest.compareDocumentPosition(boxes()[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("stores both chosen ids and returns to the list", async () => {
    const { db, user } = await renderScreen();
    await fillBench(user);
    await user.click(screen.getByRole("checkbox", { name: "Peito" }));
    await user.click(screen.getByRole("checkbox", { name: "Tríceps" }));

    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/exercises"));
    const [stored] = await db.exercises.toArray();
    expect([...(stored.muscleGroupIds ?? [])].sort()).toEqual(
      [await seededGroupId(db), await seededGroupId(db, "Tríceps")].sort(),
    );
  });

  it("with none checked writes nothing, shows the message and focuses the first box", async () => {
    const { db, user } = await renderScreen();
    await fillBench(user);

    await user.click(screen.getByRole("button", { name: "Save" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Choose at least one muscle group.");
    for (const box of boxes()) {
      expect(box.getAttribute("aria-invalid")).toBe("true");
      expect(box.getAttribute("aria-describedby")).toBe(alert.id);
    }
    expect(document.activeElement).toBe(
      screen.getByRole("checkbox", { name: "Abdômen (Core)" }),
    );
    expect(await db.exercises.count()).toBe(0);
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("says so, with a link to manage them, when there are no groups", async () => {
    await renderScreen((db) => db.muscleGroups.clear());

    expect(screen.getByText("No muscle groups yet.")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Manage muscle groups" })
        .getAttribute("href"),
    ).toBe("/settings/muscle-groups");
  });

  it("shows a group added in the database with no reload", async () => {
    const { db } = await renderScreen();

    await act(() =>
      db.muscleGroups.add({ id: crypto.randomUUID(), name: "Pescoço" }),
    );

    expect(
      await screen.findByRole("checkbox", { name: "Pescoço" }),
    ).toBeTruthy();
  });

  it("keeps touch targets, passes axe, also with the error showing", async () => {
    const { user, container } = await renderScreen();
    for (const label of boxes().map((box) => box.closest("label"))) {
      expect(label?.style.minHeight).toBe(`${sizing.touchTarget}px`);
    }
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Save" }));
    await screen.findAllByRole("alert");

    expect(await axe(container)).toHaveNoViolations();
  });
});
