import { render, screen } from "@testing-library/react";
import { afterAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  PERSISTENCE_WARNING_TEXT,
  persistenceStateFor,
  withAppShell,
} from "@/testing/appShellContext";
import StorageStatusSection from "./StorageStatusSection";

// The version is read once, when the module loads (next.config.ts inlines
// these at build time), so the values must exist before the import above.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_APP_VERSION = "0.1.0";
  process.env.NEXT_PUBLIC_COMMIT_SHA =
    "e2a96cc1f0d2b3a4c5d6e7f8091a2b3c4d5e6f70";
});

afterAll(() => {
  delete process.env.NEXT_PUBLIC_APP_VERSION;
  delete process.env.NEXT_PUBLIC_COMMIT_SHA;
});

/** The value shown next to a `<dt>` label. */
function valueOf(label: string): string | null {
  const term = screen.getByText(label, { selector: "dt" });
  return term.nextElementSibling?.textContent ?? null;
}

describe("StorageStatusSection", () => {
  it("is a section labelled Storage and offline", () => {
    render(withAppShell(<StorageStatusSection />));

    expect(
      screen.getByRole("region", { name: "Storage and offline" }),
    ).toBeTruthy();
  });

  describe("Offline use", () => {
    it("says not ready while no service worker controls the page (criterion 6)", () => {
      render(withAppShell(<StorageStatusSection />, { offlineReady: false }));

      expect(valueOf("Offline use")).toBe(
        "Not ready yet. Open storva once while online.",
      );
    });

    it("says Ready once a service worker controls the page", () => {
      render(withAppShell(<StorageStatusSection />, { offlineReady: true }));

      expect(valueOf("Offline use")).toBe("Ready");
    });
  });

  describe("Persistent storage", () => {
    it.each([
      ["granted", "Granted"],
      ["denied", "Not granted"],
      ["throwing", "Not granted"],
      ["missing", "Not supported"],
    ] as const)("shows %s storage as %s", async (situation, label) => {
      const storagePersistence = await persistenceStateFor(situation);

      render(withAppShell(<StorageStatusSection />, { storagePersistence }));

      expect(valueOf("Persistent storage")).toBe(label);
    });

    it("shows Checking until this launch's check finishes", () => {
      render(withAppShell(<StorageStatusSection />));

      expect(valueOf("Persistent storage")).toBe("Checking");
    });
  });

  it("shows the app version with the short commit SHA", () => {
    render(withAppShell(<StorageStatusSection />));

    expect(valueOf("App version")).toBe("0.1.0 (e2a96cc)");
  });

  it.each(["denied", "missing", "throwing"] as const)(
    "shows the persistence warning without a dismiss control when storage is not persisted (%s)",
    async (situation) => {
      const storagePersistence = await persistenceStateFor(situation);

      render(withAppShell(<StorageStatusSection />, { storagePersistence }));

      expect(screen.getByRole("status").textContent).toBe(
        PERSISTENCE_WARNING_TEXT,
      );
      expect(screen.queryByRole("button")).toBeNull();
    },
  );

  it("shows no persistence warning when storage is persisted", async () => {
    const storagePersistence = await persistenceStateFor("granted");

    render(withAppShell(<StorageStatusSection />, { storagePersistence }));

    expect(screen.queryByText(PERSISTENCE_WARNING_TEXT)).toBeNull();
  });

  it("has no detectable accessibility violations with the warning shown", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    const { container } = render(
      withAppShell(<StorageStatusSection />, { storagePersistence }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
