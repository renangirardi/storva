// Exact texts from the workout-session Feature Brief, scope item 9a.
export const UNREADABLE_SESSION_MESSAGES = {
  explanation:
    "storva can't read this workout in progress, so it can't be resumed or finished. Nothing has been deleted. To start another workout, discard it first.",
  discardConfirmation:
    "Discard this workout that can't be read? Its data will be lost and can't be recovered. Exercise defaults stay as they are.",
  startRefused:
    "Another workout in progress can't be read. Discard it above before starting this one.",
} as const;

function positionSuffix(position: number, count: number): string {
  return count > 1 ? `, ${position} of ${count}` : "";
}

export function unreadableDiscardName(position: number, count: number): string {
  return `Discard workout that can't be read${positionSuffix(position, count)}`;
}

/** Landmark name; unlike the visible heading, unique among the sections. */
export function unreadableSectionName(position: number, count: number): string {
  return `Workout in progress that can't be read${positionSuffix(position, count)}`;
}
