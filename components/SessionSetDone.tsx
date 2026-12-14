import { iconToggleColor, iconToggleStyle } from "@/styles/controls";
import { colors, sizing, spacing } from "@/styles/tokens";
import type { SessionSet } from "@/lib/domain/workoutSession";
import Icon from "./Icon";

export interface SessionSetDoneProps {
  /** The DOM id of the checkbox. */
  doneId: string;
  /** 1-based; the set's number on screen. */
  position: number;
  exerciseName: string;
  set: SessionSet;
  onDoneChange: (done: boolean) => void;
}

// The check sits over the checkbox, its previous flex sibling.
// The start margin includes the line's `spacing.sm` flex gap; the end margin cancels
// the space the shifted icon would otherwise take.
const centreOverBox = {
  position: "relative",
  pointerEvents: "none",
  marginInlineStart: -(spacing.sm + (sizing.touchTarget + sizing.icon) / 2),
  marginInlineEnd: (sizing.touchTarget - sizing.icon) / 2,
} as const;

/**
 * A set's `Done` toggle: a native checkbox drawn as a box (no native tick)
 * with a check icon over it (docs/features/session-set-row-icons.md). The
 * checkbox keeps its accessible name, role and `checked` state. It renders a
 * fragment, so both elements sit on the set's value line.
 */
export default function SessionSetDone({
  doneId,
  position,
  exerciseName,
  set,
  onDoneChange,
}: SessionSetDoneProps) {
  return (
    <>
      <input
        id={doneId}
        type="checkbox"
        checked={set.done}
        onChange={(event) => onDoneChange(event.target.checked)}
        aria-label={`Done, set ${position} of ${exerciseName}`}
        style={{
          ...iconToggleStyle(set.done, colors.success),
          appearance: "none",
          margin: 0,
        }}
      />
      <Icon
        name="done"
        color={iconToggleColor(set.done)}
        style={centreOverBox}
      />
    </>
  );
}
