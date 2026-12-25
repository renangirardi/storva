import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { DATABASE_NAME, StorvaDatabase } from "@/lib/db/storvaDatabase";
import { REST_TIMER_RESERVED_SPACE } from "@/styles/restTimer";
import {
  box,
  fakeBarLayout,
  observedElements,
  recordScrolls,
  rootScrollPadding,
  UPDATE_BANNER_TEXT,
} from "@/testing/bottomBarLayout";
import {
  FakeServiceWorker,
  FakeServiceWorkerContainer,
} from "@/testing/fakeServiceWorker";
import { deferred } from "@/testing/heldAction";
import { resetNavigation } from "@/testing/nextNavigation";
import {
  deleteRawDatabase,
  NEWER_NATIVE_VERSION,
  NEWER_SCHEMA_STORES,
  upgradeRawDatabase,
} from "@/testing/rawIndexedDb";
import {
  SAME_DAY,
  seedPushDaySession,
  setDeviceClock,
} from "@/testing/sessionFixtures";
import { flushEffects } from "@/testing/waits";
import AppShell from "./AppShell";
import SessionScreen from "./SessionScreen";

// docs/features/update-banner-focus-clearance.md: the reserved space through
// the real shell and, on /session, beside the real rest timer bar.

vi.mock("next/navigation", () => import("@/testing/nextNavigation"));

// Finishing and discarding can be held open after their write, which is when
// the live query shows the banner while the editor, and the bar, are still up.
const held = vi.hoisted(() => ({ end: Promise.resolve() }));

vi.mock("@/lib/db/finishWorkoutSession", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/db/finishWorkoutSession")>();
  return {
    ...actual,
    finishWorkoutSession: async (
      ...args: Parameters<typeof actual.finishWorkoutSession>
    ) => {
      const result = await actual.finishWorkoutSession(...args);
      await held.end;
      return result;
    },
  };
});

vi.mock("@/lib/db/discardWorkoutSession", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/db/discardWorkoutSession")>();
  return {
    ...actual,
    discardWorkoutSession: async (
      ...args: Parameters<typeof actual.discardWorkoutSession>
    ) => {
      const result = await actual.discardWorkoutSession(...args);
      await held.end;
      return result;
    },
  };
});

const BANNER_SPACE = "146px";

const serviceWorker = new FakeServiceWorkerContainer({
  controller: new FakeServiceWorker("v1"),
});

beforeAll(() => {
  Object.defineProperty(navigator, "serviceWorker", {
    value: serviceWorker.asContainer(),
    configurable: true,
  });
});

beforeEach(() => {
  setDeviceClock(SAME_DAY);
  held.end = Promise.resolve();
});

afterEach(async () => {
  cleanup();
  act(() => {
    serviceWorker.registration.waiting = null;
    serviceWorker.registration.dispatchEvent(new Event("updatefound"));
  });
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetNavigation();
  await deleteRawDatabase(DATABASE_NAME);
});

function deployUpdate(): void {
  act(() => {
    serviceWorker.deployUpdate("v2");
  });
}

async function seedSession(): Promise<void> {
  const db = new StorvaDatabase();
  try {
    await seedPushDaySession(db);
  } finally {
    db.close();
  }
}

const bannerText = () => screen.queryByText(UPDATE_BANNER_TEXT);
const bar = () => screen.queryByRole("group", { name: "Rest timer" });

async function expectReserved(value: string): Promise<void> {
  await waitFor(() => expect(rootScrollPadding()).toBe(value));
}

async function renderShellWithBanner() {
  const layout = fakeBarLayout(114);
  render(
    <AppShell>
      <input type="text" aria-label="Name" />
    </AppShell>,
  );
  const field = await screen.findByRole("textbox", { name: "Name" });
  return { layout, field };
}

describe("the banner's space in the app shell", () => {
  it("scrolls the focused field the arriving banner covers, without moving focus (criterion 3)", async () => {
    const scrolls = recordScrolls();
    const { layout, field } = await renderShellWithBanner();
    layout.place(field, box(556, 604));
    field.focus();

    deployUpdate();

    await waitFor(() => expect(scrolls).toHaveLength(1));
    expect(scrolls[0].target).toBe(field);
    expect(scrolls[0].reserved).toBe(BANNER_SPACE);
    expect(document.activeElement).toBe(field);
  });

  it("removes the space and stops observing when a session starts (criterion 2)", async () => {
    await renderShellWithBanner();
    deployUpdate();
    await expectReserved(BANNER_SPACE);

    await act(seedSession);

    await expectReserved("");
    expect(bannerText()).toBeNull();
    expect(observedElements()).toEqual([]);
  });

  it("reserves the space with the database blocked, and Later removes it with the banner (criterion 5)", async () => {
    await upgradeRawDatabase(
      DATABASE_NAME,
      NEWER_NATIVE_VERSION,
      NEWER_SCHEMA_STORES,
    );
    fakeBarLayout(114);
    render(
      <AppShell>
        <p>Screen content</p>
      </AppShell>,
    );
    await screen.findByRole("alert");

    deployUpdate();
    await expectReserved(BANNER_SPACE);
    await userEvent.click(screen.getByRole("button", { name: "Later" }));

    expect(bannerText()).toBeNull();
    expect(rootScrollPadding()).toBe("");
  });
});

describe("the two owners on /session (criterion 4)", () => {
  async function renderSessionScreen() {
    fakeBarLayout(114);
    return render(
      <AppShell>
        <SessionScreen />
      </AppShell>,
    );
  }

  async function endingWith(confirmLabel: "Finish" | "Discard") {
    const user = userEvent.setup();
    if (confirmLabel === "Finish") {
      await user.click(
        screen.getByRole("checkbox", { name: /Done, set 1 of Bench press/ }),
      );
    }
    await user.click(
      screen.getByRole("button", { name: `${confirmLabel} workout` }),
    );
    await user.click(await screen.findByRole("button", { name: confirmLabel }));
  }

  it.each(["Finish", "Discard"] as const)(
    "keeps the banner's space when the banner shows before %s removes the bar",
    async (confirmLabel) => {
      const end = deferred<void>();
      held.end = end.promise;
      await seedSession();
      await renderSessionScreen();
      await screen.findByRole("group", { name: "Rest timer" });
      await expectReserved(REST_TIMER_RESERVED_SPACE);
      deployUpdate();
      expect(bannerText()).toBeNull();

      await endingWith(confirmLabel);
      await waitFor(() => expect(bannerText()).not.toBeNull());
      expect(bar()).not.toBeNull();
      expect([BANNER_SPACE, REST_TIMER_RESERVED_SPACE]).toContain(
        rootScrollPadding(),
      );
      await act(async () => end.resolve());

      await waitFor(() => expect(bar()).toBeNull());
      flushEffects();
      expect(rootScrollPadding()).toBe(BANNER_SPACE);
    },
  );

  it("leaves the bar's space when a session starts while the banner shows", async () => {
    await renderSessionScreen();
    await screen.findByText("No workout in progress.");
    deployUpdate();
    await expectReserved(BANNER_SPACE);

    await act(seedSession);

    await screen.findByRole("group", { name: "Rest timer" });
    await waitFor(() => expect(bannerText()).toBeNull());
    await expectReserved(REST_TIMER_RESERVED_SPACE);
  });

  it("leaves the banner's space when the database closing swaps the bar for the banner", async () => {
    await seedSession();
    await renderSessionScreen();
    await screen.findByRole("group", { name: "Rest timer" });
    deployUpdate();
    await expectReserved(REST_TIMER_RESERVED_SPACE);

    await act(() => upgradeRawDatabase(DATABASE_NAME, NEWER_NATIVE_VERSION));

    await waitFor(() => expect(bannerText()).not.toBeNull());
    expect(bar()).toBeNull();
    flushEffects();
    expect(rootScrollPadding()).toBe(BANNER_SPACE);
  });
});
