import { vi } from "vitest";
import type { ServiceWorkerContainerLike } from "@/lib/platform/createServiceWorkerUpdater";

/**
 * Test double for the Service Worker API. It models only what the update
 * prompt observes: the controller, the registration's installing/waiting
 * workers, and the `controllerchange` / `updatefound` / `statechange` events.
 */
export class FakeServiceWorker extends EventTarget {
  state: ServiceWorkerState = "installing";
  readonly postMessage = vi.fn();

  constructor(readonly label: string) {
    super();
  }

  setState(state: ServiceWorkerState): void {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

export class FakeRegistration extends EventTarget {
  installing: FakeServiceWorker | null = null;
  waiting: FakeServiceWorker | null = null;
  active: FakeServiceWorker | null = null;
  readonly update = vi.fn(async () => {});
}

export interface FakeContainerOptions {
  /** The worker controlling the page at load time (`null` on a first visit). */
  controller?: FakeServiceWorker | null;
  /** `pending` never resolves, like a page with no registration yet. */
  ready?: "resolved" | "pending" | "rejected";
}

export class FakeServiceWorkerContainer extends EventTarget {
  controller: FakeServiceWorker | null;
  readonly registration = new FakeRegistration();
  readonly ready: Promise<FakeRegistration>;

  constructor({
    controller = null,
    ready = "resolved",
  }: FakeContainerOptions = {}) {
    super();
    this.controller = controller;
    this.registration.active = controller;
    if (ready === "resolved") {
      this.ready = Promise.resolve(this.registration);
    } else if (ready === "rejected") {
      this.ready = Promise.reject(new Error("No registration"));
      this.ready.catch(() => {});
    } else {
      this.ready = new Promise(() => {});
    }
  }

  asContainer(): ServiceWorkerContainerLike {
    return this as unknown as ServiceWorkerContainerLike;
  }

  /** A new deploy: a worker installs and then waits (`skipWaiting: false`). */
  deployUpdate(label: string): FakeServiceWorker {
    const worker = new FakeServiceWorker(label);
    const previousWaiting = this.registration.waiting;
    this.registration.installing = worker;
    this.registration.dispatchEvent(new Event("updatefound"));
    this.registration.installing = null;
    this.registration.waiting = worker;
    worker.setState("installed");
    if (previousWaiting) {
      previousWaiting.setState("redundant");
    }
    return worker;
  }

  /** `worker` becomes the controller (activation plus `clientsClaim`). */
  takeControl(worker: FakeServiceWorker): void {
    if (this.registration.waiting === worker) {
      this.registration.waiting = null;
    }
    this.registration.active = worker;
    this.controller = worker;
    worker.setState("activated");
    this.dispatchEvent(new Event("controllerchange"));
  }
}

/** Lets pending promise callbacks (such as `ready.then`) run. */
export function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
