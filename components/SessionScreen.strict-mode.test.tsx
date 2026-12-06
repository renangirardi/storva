import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import { shownField } from "@/testing/sessionFields";
import {
  seedPushDaySession,
  SAME_DAY,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import SessionScreen from "./SessionScreen";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Typing into a field opened by its pencil under StrictMode, whose double
// effects detach and re-attach the fields' ref: focus must stay in the
// field on every keystroke (useOnDemandFields, Warden finding S1), and
// focus moved to another control must stay there (Warden finding W3).
const databases = testDatabaseFactory("storva-session-strict-mode-test");

beforeEach(() => {
  setDeviceClock(SAME_DAY);
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  resetNavigation();
  await databases.dispose();
});

async function renderStrict() {
  const db = databases.open();
  await seedPushDaySession(db);
  const user = userEvent.setup();
  render(<StrictMode>{withAppShell(<SessionScreen />, { db })}</StrictMode>);
  await screen.findByRole("button", { name: "Finish workout" });
  return user;
}

describe("SessionScreen under StrictMode (S1)", () => {
  it.each([
    [
      "a set pencil",
      "Edit set 1 of Bench press",
      "Load (kg) for set 1 of Bench press",
    ],
    [
      "the rest pencil",
      "Edit rest for Bench press",
      "Rest (seconds) for Bench press",
    ],
  ])(
    "keeps every typed character and the focus in the field opened by %s",
    async (_, pencil, name) => {
      const user = await renderStrict();
      await user.click(screen.getByRole("button", { name: pencil }));
      await waitFor(() =>
        expect(document.activeElement).toBe(shownField(name)),
      );
      const before = shownField(name).value;

      await user.keyboard("1234");

      expect(shownField(name).value).toBe(`${before}1234`);
      expect(document.activeElement).toBe(shownField(name));
    },
  );

  it.each([
    ["a set pencil", "Edit set 1 of Bench press"],
    ["the rest pencil", "Edit rest for Bench press"],
  ])(
    "keeps focus on Done after opening %s and leaving it untyped (W3)",
    async (_, pencil) => {
      const user = await renderStrict();
      await user.click(screen.getByRole("button", { name: pencil }));
      await waitFor(() =>
        expect(document.activeElement?.tagName).toBe("INPUT"),
      );
      const done = screen.getByRole<HTMLInputElement>("checkbox", {
        name: "Done, set 1 of Bench press",
      });
      const wasChecked = done.checked;

      await user.click(done);

      await waitFor(() => expect(done.checked).toBe(!wasChecked));
      expect(document.activeElement).toBe(done);
      expect(document.activeElement).not.toBe(
        screen.getByRole("button", { name: pencil }),
      );
    },
  );
});
