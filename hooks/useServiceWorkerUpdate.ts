"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { decideUpdateReload } from "@/lib/domain/decideUpdateReload";
import { shouldCheckForUpdate } from "@/lib/domain/shouldCheckForUpdate";
import {
  shouldShowUpdateBanner,
  type SessionActivity,
} from "@/lib/domain/shouldShowUpdateBanner";
import {
  createServiceWorkerUpdater,
  type ServiceWorkerStatus,
  type ServiceWorkerUpdater,
} from "@/lib/platform/createServiceWorkerUpdater";
import { logEvent } from "@/lib/platform/logEvent";

const SERVER_STATUS: ServiceWorkerStatus = {
  registered: false,
  controlled: false,
  updateWaiting: false,
};

let windowUpdater: ServiceWorkerUpdater | undefined;

// One updater per window: it owns the reload-on-controller-change listener,
// which must exist exactly once however often the shell remounts.
function getWindowUpdater(): ServiceWorkerUpdater {
  windowUpdater ??= createServiceWorkerUpdater(
    "serviceWorker" in navigator ? navigator.serviceWorker : undefined,
    {
      reload: () => window.location.reload(),
      onCheckFailed: (error) =>
        logEvent("warn", "Update check failed", {
          errorName: error instanceof Error ? error.name : "Error",
        }),
    },
  );
  return windowUpdater;
}

export interface UseServiceWorkerUpdateOptions {
  sessionActivity: SessionActivity;
  recheckSessionActivity: () => Promise<SessionActivity>;
  /** For tests; defaults to this window's updater. */
  updater?: ServiceWorkerUpdater;
}

export interface ServiceWorkerUpdate {
  offlineReady: boolean;
  showBanner: boolean;
  reload: () => Promise<void>;
  later: () => void;
}

export function useServiceWorkerUpdate({
  sessionActivity,
  recheckSessionActivity,
  updater: injectedUpdater,
}: UseServiceWorkerUpdateOptions): ServiceWorkerUpdate {
  const [updater] = useState<ServiceWorkerUpdater | undefined>(() => {
    if (injectedUpdater) {
      return injectedUpdater;
    }
    return typeof window === "undefined" ? undefined : getWindowUpdater();
  });
  const subscribe = useCallback(
    (listener: () => void) => updater?.subscribe(listener) ?? (() => {}),
    [updater],
  );
  const status = useSyncExternalStore(
    subscribe,
    () => updater?.getStatus() ?? SERVER_STATUS,
    () => SERVER_STATUS,
  );

  const [dismissed, setDismissed] = useState(false);
  // A fresh read can be newer than the live query. It applies until the live
  // value changes.
  const [recheck, setRecheck] = useState<{
    basedOn: SessionActivity;
    activity: SessionActivity;
  } | null>(null);
  const lastCheckAt = useRef<Date | null>(null);

  const checkIfDue = useCallback(() => {
    const now = new Date();
    if (
      !updater ||
      !shouldCheckForUpdate({
        online: navigator.onLine,
        now,
        lastCheckAt: lastCheckAt.current,
      })
    ) {
      return;
    }
    lastCheckAt.current = now;
    void updater.checkForUpdate();
  }, [updater]);

  // The launch check waits for the registration, which may only appear after
  // the first render.
  useEffect(() => {
    if (status.registered) {
      checkIfDue();
    }
  }, [status.registered, checkIfDue]);

  // The live query only sees writes made through Dexie. A fresh read when an
  // update starts waiting, and on each return to the foreground, also covers
  // records written any other way (for example seeded through DevTools).
  const refreshSessionCheck = useCallback(async () => {
    const activity = await recheckSessionActivity();
    setRecheck({ basedOn: sessionActivity, activity });
    return activity;
  }, [recheckSessionActivity, sessionActivity]);

  useEffect(() => {
    if (!status.updateWaiting) {
      return;
    }
    let active = true;
    void recheckSessionActivity().then((activity) => {
      if (active) {
        setRecheck({ basedOn: sessionActivity, activity });
      }
    });
    return () => {
      active = false;
    };
  }, [status.updateWaiting, recheckSessionActivity, sessionActivity]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") {
        return;
      }
      checkIfDue();
      if (status.updateWaiting) {
        void refreshSessionCheck();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [checkIfDue, refreshSessionCheck, status.updateWaiting]);

  const effectiveActivity =
    recheck?.basedOn === sessionActivity ? recheck.activity : sessionActivity;

  const reload = useCallback(async () => {
    const activity = await refreshSessionCheck();
    if (decideUpdateReload(activity) === "activate") {
      updater?.activateUpdate();
    }
  }, [refreshSessionCheck, updater]);

  const later = useCallback(() => setDismissed(true), []);

  return {
    offlineReady: status.controlled,
    showBanner: shouldShowUpdateBanner({
      updateWaiting: status.updateWaiting,
      dismissed,
      sessionActivity: effectiveActivity,
    }),
    reload,
    later,
  };
}
