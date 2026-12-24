import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  PERSISTENCE_WARNING_TEXT,
  persistenceStateFor,
  withAppShell,
} from "@/testing/appShellContext";
import PersistenceWarning from "./PersistenceWarning";

describe("PersistenceWarning", () => {
  it.each(["denied", "missing", "throwing"] as const)(
    "shows the warning when storage is not persisted (%s)",
    async (situation) => {
      const storagePersistence = await persistenceStateFor(situation);

      render(withAppShell(<PersistenceWarning />, { storagePersistence }));

      expect(screen.getByRole("status").textContent).toContain(
        PERSISTENCE_WARNING_TEXT,
      );
    },
  );

  it("shows nothing when storage is persisted", async () => {
    const storagePersistence = await persistenceStateFor("granted");

    const { container } = render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence,
      }),
    );

    expect(container.textContent).toBe("");
  });

  it("shows nothing before this launch's check has finished", () => {
    const { container } = render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence: null,
      }),
    );

    expect(container.textContent).toBe("");
  });

  it("links to Settings when asked to", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence,
      }),
    );

    expect(
      screen.getByRole("link", { name: "Go to Backup" }).getAttribute("href"),
    ).toBe("/settings#backup");
  });

  it("shows the text alone without a link by default", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    render(withAppShell(<PersistenceWarning />, { storagePersistence }));

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("cannot be dismissed", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence,
      }),
    );

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("disappears on a later launch where storage is persisted", async () => {
    const { rerender } = render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence: await persistenceStateFor("denied"),
      }),
    );

    rerender(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence: await persistenceStateFor("granted"),
      }),
    );

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("has no detectable accessibility violations", async () => {
    const storagePersistence = await persistenceStateFor("denied");

    const { container } = render(
      withAppShell(<PersistenceWarning linkToSettings />, {
        storagePersistence,
      }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });
});
