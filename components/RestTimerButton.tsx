import {
  primaryButtonStyle,
  secondaryButtonStyle,
  unavailableButtonStyle,
} from "@/styles/controls";
import Icon from "./Icon";

export interface RestTimerButtonProps {
  running: boolean;
  /** Start has nothing to time: dimmed, still focusable, does nothing. */
  unavailable: boolean;
  onPress: () => void;
}

/** The one Start / Stop button; the same element in every state. */
export default function RestTimerButton({
  running,
  unavailable,
  onPress,
}: RestTimerButtonProps) {
  let style = running ? secondaryButtonStyle : primaryButtonStyle;
  if (unavailable) {
    style = { ...secondaryButtonStyle, ...unavailableButtonStyle };
  }
  return (
    <button
      type="button"
      aria-disabled={unavailable ? "true" : undefined}
      onClick={onPress}
      style={style}
    >
      <Icon name={running ? "discard" : "start"} />
      {running ? "Stop rest" : "Start rest"}
    </button>
  );
}
