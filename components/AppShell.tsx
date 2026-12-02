"use client";

import { useMemo, type ReactNode } from "react";
import { AppShellContext, type AppShellValue } from "@/hooks/useAppShell";
import { useDatabaseGuard } from "@/hooks/useDatabaseGuard";
import { useServiceWorkerUpdate } from "@/hooks/useServiceWorkerUpdate";
import { useSessionActivity } from "@/hooks/useSessionActivity";
import { useSessionExpiryCheck } from "@/hooks/useSessionExpiryCheck";
import { useStoragePersistence } from "@/hooks/useStoragePersistence";
import { spacing } from "@/styles/tokens";
import DatabaseBlockedMessage from "./DatabaseBlockedMessage";
import LoadingScreen from "./LoadingScreen";
import UpdateBanner from "./UpdateBanner";

function reloadPage(): void {
  window.location.reload();
}

/**
 * App-level frame around every route. Screens render only once the database
 * is open, so none of them can read or write before the open guard has run.
 * The update banner sits outside that gate: it must stay reachable while the
 * database is blocked, because an update is how a newer-version block is
 * resolved.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { state: database, retry } = useDatabaseGuard();
  const db = database.status === "open" ? database.db : null;
  const storagePersistence = useStoragePersistence(db);
  // Launch and each return to the foreground: a session from an earlier day
  // must not keep holding the update banner or the delete blocks.
  useSessionExpiryCheck(db, { recheckOnVisible: true });
  const session = useSessionActivity(database);
  const update = useServiceWorkerUpdate({
    sessionActivity: session.activity,
    recheckSessionActivity: session.recheck,
  });

  const shell = useMemo<AppShellValue>(
    () => ({ db, storagePersistence, offlineReady: update.offlineReady }),
    [db, storagePersistence, update.offlineReady],
  );

  let content: ReactNode;
  if (database.status === "opening") {
    content = <LoadingScreen />;
  } else if (database.status === "open") {
    content = children;
  } else {
    content = (
      <DatabaseBlockedMessage
        reason={database}
        onCheckAgain={retry}
        onReload={reloadPage}
      />
    );
  }

  return (
    <AppShellContext value={shell}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: `calc(100vh - ${2 * spacing.md}px)`,
        }}
      >
        <div style={{ flex: 1 }}>{content}</div>
        {update.showBanner && (
          <UpdateBanner
            onReload={() => void update.reload()}
            onLater={update.later}
          />
        )}
      </div>
    </AppShellContext>
  );
}
