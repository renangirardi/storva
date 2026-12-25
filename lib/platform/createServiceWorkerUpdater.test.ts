import { describe, expect, it, vi } from "vitest";
import {
  FakeServiceWorker,
  FakeServiceWorkerContainer,
  flushPromises,
} from "@/testing/fakeServiceWorker";
import { createServiceWorkerUpdater } from "./createServiceWorkerUpdater";

const SKIP_WAITING = { type: "SKIP_WAITING" };

async function setUp(
  options: ConstructorParameters<typeof FakeServiceWorkerContainer>[0] = {},
) {
  const container = new FakeServiceWorkerContainer(options);
  const reload = vi.fn();
  const onCheckFailed = vi.fn();
  const updater = createServiceWorkerUpdater(container.asContainer(), {
    reload,
    onCheckFailed,
  });
  await flushPromises();
  return { container, updater, reload, onCheckFailed };
}

function controlledPage() {
  return { controller: new FakeServiceWorker("v1") };
}

describe("createServiceWorkerUpdater", () => {
  describe("status", () => {
    it("reports a page with no controller as not offline-ready", async () => {
      const { updater } = await setUp();

      expect(updater.getStatus()).toEqual({
        registered: true,
        controlled: false,
        updateWaiting: false,
      });
    });

    it("reports a controlled page as offline-ready", async () => {
      const { updater } = await setUp(controlledPage());

      expect(updater.getStatus().controlled).toBe(true);
    });

    it("reports not registered while the registration is not ready", async () => {
      const { updater } = await setUp({ ready: "pending" });

      expect(updater.getStatus()).toEqual({
        registered: false,
        controlled: false,
        updateWaiting: false,
      });
    });

    it("stays unregistered when the registration fails", async () => {
      const { updater } = await setUp({ ready: "rejected" });

      expect(updater.getStatus().registered).toBe(false);
    });

    it("reports an update waiting once a new worker has installed", async () => {
      const { container, updater } = await setUp(controlledPage());

      container.deployUpdate("v2");

      expect(updater.getStatus().updateWaiting).toBe(true);
    });

    it("reports an update that was already waiting at load", async () => {
      const container = new FakeServiceWorkerContainer(controlledPage());
      container.registration.waiting = new FakeServiceWorker("v2");

      const updater = createServiceWorkerUpdater(container.asContainer(), {
        reload: vi.fn(),
      });
      await flushPromises();

      expect(updater.getStatus().updateWaiting).toBe(true);
    });

    it("returns the same status object until something changes", async () => {
      const { container, updater } = await setUp(controlledPage());
      const first = updater.getStatus();

      container.registration.dispatchEvent(new Event("updatefound"));

      expect(updater.getStatus()).toBe(first);
    });

    it("notifies subscribers when the status changes", async () => {
      const { container, updater } = await setUp(controlledPage());
      const listener = vi.fn();
      updater.subscribe(listener);

      container.deployUpdate("v2");

      expect(listener).toHaveBeenCalled();
    });

    it("stops notifying a listener after it unsubscribes", async () => {
      const { container, updater } = await setUp(controlledPage());
      const listener = vi.fn();
      const unsubscribe = updater.subscribe(listener);

      unsubscribe();
      container.deployUpdate("v2");

      expect(listener).not.toHaveBeenCalled();
    });
  });

  describe("never activating or reloading without a user tap (criterion 14)", () => {
    it("does not reload when the first worker takes control after install", async () => {
      const { container, updater, reload } = await setUp();

      container.takeControl(new FakeServiceWorker("v1"));

      expect(reload).not.toHaveBeenCalled();
      expect(updater.getStatus().controlled).toBe(true);
    });

    it("does not activate a waiting worker on its own", async () => {
      const { container, reload } = await setUp(controlledPage());

      const waiting = container.deployUpdate("v2");
      await flushPromises();

      expect(waiting.postMessage).not.toHaveBeenCalled();
      expect(reload).not.toHaveBeenCalled();
    });

    it("does not activate a waiting worker when checking for an update", async () => {
      const { container, updater } = await setUp(controlledPage());
      const waiting = container.deployUpdate("v2");

      await updater.checkForUpdate();

      expect(waiting.postMessage).not.toHaveBeenCalled();
    });

    it("tells the waiting worker to skip waiting only when activateUpdate is called", async () => {
      const { container, updater } = await setUp(controlledPage());
      const waiting = container.deployUpdate("v2");

      expect(updater.activateUpdate()).toBe(true);

      expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(SKIP_WAITING);
    });

    it("reloads once the activated worker takes control", async () => {
      const { container, updater, reload } = await setUp(controlledPage());
      const waiting = container.deployUpdate("v2");
      updater.activateUpdate();

      container.takeControl(waiting);

      expect(reload).toHaveBeenCalledTimes(1);
    });

    it("reloads after activateUpdate even when the page was not controlled before", async () => {
      const { container, updater, reload } = await setUp();
      const waiting = container.deployUpdate("v2");
      updater.activateUpdate();

      container.takeControl(waiting);

      expect(reload).toHaveBeenCalledTimes(1);
    });

    it("reloads only once when several controller changes follow", async () => {
      const { container, updater, reload } = await setUp(controlledPage());
      const waiting = container.deployUpdate("v2");
      updater.activateUpdate();

      container.takeControl(waiting);
      container.takeControl(new FakeServiceWorker("v3"));

      expect(reload).toHaveBeenCalledTimes(1);
    });

    it("reloads when another window's Reload replaces this page's controller", async () => {
      const { container, reload } = await setUp(controlledPage());
      const waiting = container.deployUpdate("v2");

      container.takeControl(waiting);

      expect(reload).toHaveBeenCalledTimes(1);
    });

    it("does not reload when the controller is removed, as when site data is cleared", async () => {
      const { container, reload } = await setUp(controlledPage());

      container.controller = null;
      container.dispatchEvent(new Event("controllerchange"));

      expect(reload).not.toHaveBeenCalled();
    });

    it("does nothing when activateUpdate is called with no worker waiting", async () => {
      const { container, updater, reload } = await setUp(controlledPage());

      expect(updater.activateUpdate()).toBe(false);
      expect(container.controller?.postMessage).not.toHaveBeenCalled();
      expect(reload).not.toHaveBeenCalled();
    });

    it("does not reload on a first-install controller change that follows a failed activateUpdate", async () => {
      const { container, updater, reload } = await setUp();
      updater.activateUpdate();

      container.takeControl(new FakeServiceWorker("v1"));

      expect(reload).not.toHaveBeenCalled();
    });

    it("activates the newest worker after several deploys in a row", async () => {
      const { container, updater } = await setUp(controlledPage());
      const older = container.deployUpdate("v2");
      const newest = container.deployUpdate("v3");

      updater.activateUpdate();

      expect(newest.postMessage).toHaveBeenCalledExactlyOnceWith(SKIP_WAITING);
      expect(older.postMessage).not.toHaveBeenCalled();
    });

    it("stops reacting to controller changes after dispose", async () => {
      const { container, updater, reload } = await setUp(controlledPage());
      const waiting = container.deployUpdate("v2");
      updater.activateUpdate();

      updater.dispose();
      container.takeControl(waiting);

      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe("checkForUpdate", () => {
    it("asks the registration to check for a new version", async () => {
      const { container, updater } = await setUp(controlledPage());

      await updater.checkForUpdate();

      expect(container.registration.update).toHaveBeenCalledTimes(1);
    });

    it("does nothing before the registration is ready", async () => {
      const { container, updater } = await setUp({ ready: "pending" });

      await updater.checkForUpdate();

      expect(container.registration.update).not.toHaveBeenCalled();
    });

    it("reports a failed check instead of throwing", async () => {
      const { container, updater, onCheckFailed } =
        await setUp(controlledPage());
      const failure = new TypeError("Failed to fetch");
      container.registration.update.mockRejectedValueOnce(failure);

      await expect(updater.checkForUpdate()).resolves.toBeUndefined();
      expect(onCheckFailed).toHaveBeenCalledExactlyOnceWith(failure);
    });
  });

  describe("without the Service Worker API (next dev)", () => {
    it("reports nothing registered, controlled or waiting", () => {
      const updater = createServiceWorkerUpdater(undefined, {
        reload: vi.fn(),
      });

      expect(updater.getStatus()).toEqual({
        registered: false,
        controlled: false,
        updateWaiting: false,
      });
    });

    it("never activates anything", async () => {
      const reload = vi.fn();
      const updater = createServiceWorkerUpdater(undefined, { reload });
      const unsubscribe = updater.subscribe(vi.fn());

      await updater.checkForUpdate();
      unsubscribe();
      updater.dispose();

      expect(updater.activateUpdate()).toBe(false);
      expect(reload).not.toHaveBeenCalled();
    });
  });

  it("ignores a registration that resolves after dispose", async () => {
    let resolveReady: (value: unknown) => void = () => {};
    const container = new FakeServiceWorkerContainer(controlledPage());
    Object.defineProperty(container, "ready", {
      value: new Promise((resolve) => {
        resolveReady = resolve;
      }),
    });
    const updater = createServiceWorkerUpdater(container.asContainer(), {
      reload: vi.fn(),
    });

    updater.dispose();
    resolveReady(container.registration);
    await flushPromises();

    expect(updater.getStatus().registered).toBe(false);
  });
});
