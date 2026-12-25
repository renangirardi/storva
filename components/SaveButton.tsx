import { primaryButtonStyle } from "@/styles/controls";
import Icon from "./Icon";

export interface SaveButtonProps {
  /**
   * A save is running. The button stays focusable and is announced as
   * disabled; the form's submit handler ignores a second submit.
   */
  busy: boolean;
}

/** A form's `Save` submit button. */
export default function SaveButton({ busy }: SaveButtonProps) {
  return (
    <button
      type="submit"
      aria-disabled={busy ? true : undefined}
      style={primaryButtonStyle}
    >
      <Icon name="save" />
      Save
    </button>
  );
}
