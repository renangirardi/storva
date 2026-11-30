export type DatabaseOpenFailure =
  { status: "newer-version" } | { status: "failed"; errorName: string };

function nameOf(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "name" in error) {
    const { name } = error;
    return typeof name === "string" && name.length > 0 ? name : undefined;
  }
  return undefined;
}

function innerOf(error: unknown): unknown {
  return typeof error === "object" && error !== null && "inner" in error
    ? error.inner
    : undefined;
}

/**
 * Sorts a database-open error into the cases the app shows differently.
 * Dexie wraps some native errors in `OpenFailedError` with the cause in
 * `inner`; the inner name is the one worth showing.
 */
export function classifyDatabaseOpenError(error: unknown): DatabaseOpenFailure {
  const name = nameOf(error);
  const innerName = nameOf(innerOf(error));

  if (name === "VersionError" || innerName === "VersionError") {
    return { status: "newer-version" };
  }
  if (name === "OpenFailedError" && innerName) {
    return { status: "failed", errorName: innerName };
  }
  return { status: "failed", errorName: name ?? "Error" };
}
