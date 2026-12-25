import type { StorvaDatabase } from "./storvaDatabase";

// By name: a `DOMException` from another realm is no `Error` here.
function isClosingError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "InvalidStateError"
  );
}

/**
 * Closes `db` for good and calls `onClosed`, once, when the browser closes the
 * connection. Dexie alone would reopen it on the next query, creating an empty
 * database if the data was cleared.
 *
 * Call before `db.open()`. Call the returned function once it is open.
 */
export function watchForBrowserClose(
  db: StorvaDatabase,
  onClosed: () => void,
): () => void {
  let closed = false;
  const handleClose = () => {
    if (closed) {
      return;
    }
    closed = true;
    db.close({ disableAutoOpen: true });
    onClosed();
  };

  // A query can find the connection closing before its `close` event, or
  // without one ever firing. Dexie would then reopen the database at once, so
  // it has to be closed for good before the error reaches Dexie.
  db.use({
    stack: "dbcore",
    name: "watchForBrowserClose",
    create: (core) => ({
      transaction: (...args) => {
        try {
          return core.transaction(...args);
        } catch (error) {
          if (isClosingError(error)) {
            handleClose();
          }
          throw error;
        }
      },
    }),
  });

  // The native event only fires when the browser closes the connection, unlike
  // Dexie's own `close` event. Replacing Dexie's handler keeps it from turning
  // auto-open back on, in whichever order the two would have run.
  return () => {
    db.backendDB().onclose = handleClose;
  };
}
