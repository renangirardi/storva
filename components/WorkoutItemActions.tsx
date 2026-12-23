import type { CSSProperties } from "react";
import { iconButtonStyle, unavailableButtonStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";
import Icon from "./Icon";

export interface WorkoutItemActionsProps {
  /** The exercise's current name, `Missing exercise` or `Unreadable exercise`. */
  name: string;
  ids: { moveUp: string; moveDown: string; remove: string };
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

interface MoveButtonProps {
  id: string;
  word: "up" | "down";
  name: string;
  available: boolean;
  onMove: () => void;
}

function MoveButton({ id, word, name, available, onMove }: MoveButtonProps) {
  const style: CSSProperties = available
    ? iconButtonStyle
    : { ...iconButtonStyle, ...unavailableButtonStyle };
  return (
    <button
      id={id}
      type="button"
      // aria-disabled rather than disabled: after `Move up` takes a row to
      // the top, focus stays on that button instead of being dropped.
      aria-disabled={available ? undefined : true}
      aria-label={`Move ${word}, ${name}`}
      onClick={() => {
        if (available) {
          onMove();
        }
      }}
      style={style}
    >
      <Icon
        name={word === "up" ? "moveUp" : "moveDown"}
        color={available ? colors.accentWorkouts : "currentColor"}
      />
    </button>
  );
}

/**
 * The icon-only Move up, Move down and Remove buttons of one workout row
 * (docs/features/workout-form-item-actions-icons.md). Each is a 48 px square
 * named by `aria-label`; the unavailable moves stay focusable.
 */
export default function WorkoutItemActions({
  name,
  ids,
  canMoveUp,
  canMoveDown,
  onMove,
  onRemove,
}: WorkoutItemActionsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: spacing.sm,
        marginTop: spacing.sm,
      }}
    >
      <MoveButton
        id={ids.moveUp}
        word="up"
        name={name}
        available={canMoveUp}
        onMove={() => onMove(-1)}
      />
      <MoveButton
        id={ids.moveDown}
        word="down"
        name={name}
        available={canMoveDown}
        onMove={() => onMove(1)}
      />
      <button
        id={ids.remove}
        type="button"
        aria-label={`Remove ${name}`}
        onClick={onRemove}
        style={{ ...iconButtonStyle, marginInlineStart: "auto" }}
      >
        <Icon name="delete" color={colors.accentWorkouts} />
      </button>
    </div>
  );
}
