import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import NewExerciseScreen from "./NewExerciseScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-new-exercise-load-failed-test");

afterEach(async () => {
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

describe("NewExerciseScreen when the muscle groups cannot be read", () => {
  it("shows a load error instead of rendering nothing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = databases.open();
    // Storage failing underneath (IndexedDB is the external boundary here).
    vi.spyOn(db.muscleGroups, "toArray").mockRejectedValue(
      new Error("Read failed"),
    );

    render(withAppShell(<NewExerciseScreen />, { db }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Couldn't load the muscle groups. Reload storva to try again.",
    );
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  });
});
