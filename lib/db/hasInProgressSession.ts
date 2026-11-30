import type { StorvaDatabase } from "./storvaDatabase";

/**
 * The contract `workout-session` must honour: a session is running while its
 * record has `status: "in-progress"`. Only that field is read here; the rest
 * of the session shape belongs to that feature.
 */
export function isInProgressSession(record: object): boolean {
  return "status" in record && record.status === "in-progress";
}

export async function hasInProgressSession(
  db: StorvaDatabase,
): Promise<boolean> {
  const first = await db.workoutSessions.filter(isInProgressSession).first();
  return first !== undefined;
}
