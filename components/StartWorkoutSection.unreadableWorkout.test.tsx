import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation, routerPush } from "@/testing/nextNavigation";
import { seedDamagedLibrary } from "@/testing/unreadableWorkoutFixtures";
import StartWorkoutSection from "./StartWorkoutSection";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Feature: unreadable-workout-list, criterion 6 on Home.
const databases = testDatabaseFactory("storva-start-unreadable-workout-test");

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

describe("Home with an unreadable workout", () => {
  it("lists only Legs, which starts", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = databases.open();
    const { legs } = await seedDamagedLibrary(db);
    const user = userEvent.setup();
    render(<StartWorkoutSection db={db} />);

    const start = await screen.findByRole("button", { name: "Start, Legs" });

    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getAllByRole("button")).toEqual([start]);
    expect(screen.queryByText("Push day")).toBeNull();

    await user.click(start);

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/session"));
    expect(await db.workoutSessions.toArray()).toMatchObject([
      { workoutId: legs.id, status: "in-progress" },
    ]);
  });
});
