export type LogLevel = "info" | "warn" | "error";

/**
 * Monitoring Guild log shape. Client logs are only read during
 * remote-debugging sessions; nothing is sent anywhere.
 */
export function logEvent(
  level: LogLevel,
  message: string,
  context: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    message,
    context,
  });
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

/** The only part of an error that is safe to log: never its message. */
export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "Error";
}
