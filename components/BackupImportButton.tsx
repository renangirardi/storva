import { useRef, type ChangeEvent, type RefObject } from "react";
import {
  secondaryButtonStyle,
  unavailableButtonStyle,
} from "@/styles/controls";

export interface BackupImportButtonProps {
  buttonRef: RefObject<HTMLButtonElement | null>;
  unavailable: boolean;
  /** Asked at the tap, which can come before `unavailable` is redrawn. */
  isTaken: () => boolean;
  onChoose: (file: File) => void;
}

/** The `Import` button and the hidden file input that opens the picker. */
export default function BackupImportButton({
  buttonRef,
  unavailable,
  isTaken,
  onChoose,
}: BackupImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const onChange = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    // Cleared, so choosing the same file again is a change too.
    target.value = "";
    if (file) onChoose(file);
  };

  return (
    <>
      {/* No `accept`: Android may grey out a backup another app saved. */}
      <input ref={inputRef} type="file" hidden onChange={onChange} />
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!unavailable && !isTaken()) inputRef.current?.click();
        }}
        aria-disabled={unavailable}
        style={{
          ...secondaryButtonStyle,
          ...(unavailable && unavailableButtonStyle),
        }}
      >
        Import
      </button>
    </>
  );
}
