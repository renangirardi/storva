export interface ServiceWorkerStatus {
  /** A service worker registration is active for this page's scope. */
  registered: boolean;
  /** An active service worker controls this page (offline-ready). */
  controlled: boolean;
  /** A newer service worker is installed and waiting to activate. */
  updateWaiting: boolean;
}

export interface ServiceWorkerUpdater {
  /** Returns the same object until the status changes. */
  getStatus(): ServiceWorkerStatus;
  subscribe(listener: () => void): () => void;
  /** Resolves once the check is done; a failed check is reported, not thrown. */
  checkForUpdate(): Promise<void>;
  /**
   * Tells the waiting worker to activate. The page reloads when it takes
   * control. Returns `false` when no worker is waiting.
   */
  activateUpdate(): boolean;
  dispose(): void;
}

export type ServiceWorkerContainerLike = Pick<
  ServiceWorkerContainer,
  "controller" | "ready" | "addEventListener" | "removeEventListener"
>;

export interface ServiceWorkerUpdaterOptions {
  reload: () => void;
  onCheckFailed?: (error: unknown) => void;
}

// Handled by Serwist's worker when `skipWaiting` is false (app/sw.ts).
const SKIP_WAITING_MESSAGE = { type: "SKIP_WAITING" } as const;

const NO_SERVICE_WORKER: ServiceWorkerStatus = {
  registered: false,
  controlled: false,
  updateWaiting: false,
};

function createInertUpdater(): ServiceWorkerUpdater {
  return {
    getStatus: () => NO_SERVICE_WORKER,
    subscribe: () => () => {},
    checkForUpdate: async () => {},
    activateUpdate: () => false,
    dispose: () => {},
  };
}

/**
 * Thin adapter over the Service Worker API for the update prompt.
 *
 * The only reload path is a controller change that replaces an existing
 * controller (or follows `activateUpdate` in this window). A waiting worker
 * only activates on its own once every storva window is closed, so a
 * replacement while this window is open means someone tapped `Reload` here
 * or in another window. The very first worker also fires `controllerchange`
 * (because of `clientsClaim`); that one must not reload the page.
 */
export function createServiceWorkerUpdater(
  container: ServiceWorkerContainerLike | undefined,
  { reload, onCheckFailed }: ServiceWorkerUpdaterOptions,
): ServiceWorkerUpdater {
  if (!container) {
    return createInertUpdater();
  }

  const listeners = new Set<() => void>();
  const watchedWorkers = new Set<ServiceWorker>();
  let registration: ServiceWorkerRegistration | null = null;
  let wasControlled = container.controller !== null;
  let activationRequested = false;
  let reloading = false;
  let disposed = false;
  let status: ServiceWorkerStatus = {
    registered: false,
    controlled: wasControlled,
    updateWaiting: false,
  };

  const refresh = (): void => {
    if (disposed) {
      return;
    }
    const next: ServiceWorkerStatus = {
      registered: registration !== null,
      controlled: container.controller !== null,
      updateWaiting: registration?.waiting != null,
    };
    if (
      next.registered === status.registered &&
      next.controlled === status.controlled &&
      next.updateWaiting === status.updateWaiting
    ) {
      return;
    }
    status = next;
    for (const listener of listeners) {
      listener();
    }
  };

  const watchWorker = (worker: ServiceWorker | null | undefined): void => {
    if (!worker || watchedWorkers.has(worker)) {
      return;
    }
    watchedWorkers.add(worker);
    worker.addEventListener("statechange", refresh);
  };

  const onUpdateFound = (): void => {
    watchWorker(registration?.installing);
    refresh();
  };

  const onControllerChange = (): void => {
    if ((wasControlled || activationRequested) && !reloading) {
      reloading = true;
      reload();
      return;
    }
    wasControlled = container.controller !== null;
    refresh();
  };

  container.addEventListener("controllerchange", onControllerChange);
  container.ready.then(
    (ready) => {
      if (disposed) {
        return;
      }
      registration = ready;
      ready.addEventListener("updatefound", onUpdateFound);
      watchWorker(ready.installing);
      watchWorker(ready.waiting);
      refresh();
    },
    () => {},
  );

  return {
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async checkForUpdate() {
      if (!registration) {
        return;
      }
      try {
        await registration.update();
      } catch (error) {
        onCheckFailed?.(error);
      }
    },
    activateUpdate() {
      const waiting = registration?.waiting;
      if (!waiting) {
        return false;
      }
      activationRequested = true;
      waiting.postMessage(SKIP_WAITING_MESSAGE);
      return true;
    },
    dispose() {
      disposed = true;
      listeners.clear();
      container.removeEventListener("controllerchange", onControllerChange);
      registration?.removeEventListener("updatefound", onUpdateFound);
      for (const worker of watchedWorkers) {
        worker.removeEventListener("statechange", refresh);
      }
      watchedWorkers.clear();
    },
  };
}
