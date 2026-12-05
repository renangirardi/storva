import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { withAppShell } from "@/testing/appShellContext";
import { testDatabaseFactory } from "@/testing/exerciseFixtures";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import SessionPage, { metadata } from "./page";
import { expectScreenNavIcons } from "@/testing/screenNav";

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

const databases = testDatabaseFactory("storva-session-page-test");

beforeEach(() => setDeviceClock(SAME_DAY));

afterEach(async () => {
  vi.useRealTimers();
  resetNavigation();
  await databases.dispose();
});

describe("SessionPage", () => {
  it("is titled Workout and links Home", () => {
    render(withAppShell(<SessionPage />, { db: databases.open() }));

    expect(metadata.title).toBe("Workout | storva");
    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/");
  });

  it("shows the session in progress with its workout name as the heading", async () => {
    const db = databases.open();
    await seedPushDaySession(db);

    render(withAppShell(<SessionPage />, { db }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Push day" }),
    ).toBeTruthy();
  });

  it("has no detectable accessibility violations", async () => {
    const db = databases.open();
    await seedPushDaySession(db);

    const { container } = render(withAppShell(<SessionPage />, { db }));
    await screen.findByRole("button", { name: "Finish workout" });

    expect(await axe(container)).toHaveNoViolations();
  });

  it("puts a decorative icon before Home in the screen nav (ui-icons-navigation criterion 4)", () => {
    render(withAppShell(<SessionPage />, { db: databases.open() }));

    expectScreenNavIcons([["Home", "/"]]);
  });
});
