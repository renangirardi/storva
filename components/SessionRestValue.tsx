import { useOnDemandFields } from "@/hooks/useOnDemandFields";
import { formatSessionRest } from "@/lib/domain/formatRestSeconds";
import {
  mustShowFields,
  pencilAction,
  restFields,
} from "@/lib/domain/onDemandFields";
import type {
  SessionFieldDraft,
  SessionFieldInput,
} from "@/lib/domain/parseSessionField";
import type { ExerciseFieldError } from "@/lib/domain/validateExerciseForm";
import { iconToggleColor, iconToggleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";
import TextField from "./TextField";

export interface SessionRestValueProps {
  exerciseId: string;
  exerciseName: string;
  restSec: number;
  fieldId: (key: string) => string;
  drafts: Readonly<Record<string, SessionFieldDraft>>;
  errors: Readonly<Record<string, ExerciseFieldError>>;
  onFieldInput: (input: SessionFieldInput) => void;
  onFieldBlur: (key: string) => void;
}

/** The rest textbox, unchanged from before it moved behind a pencil. */
function RestField(props: SessionRestValueProps & { fieldKey: string }) {
  const { exerciseId, fieldKey } = props;
  const draft = props.drafts[fieldKey];
  return (
    <TextField
      id={props.fieldId(fieldKey)}
      label="Rest (seconds)"
      labelContext={`for ${props.exerciseName}`}
      inputMode="numeric"
      value={draft && "text" in draft ? draft.text : String(props.restSec)}
      error={props.errors[fieldKey]?.message}
      onChange={(text) =>
        props.onFieldInput({ kind: "rest", exerciseId, text })
      }
      onBlur={() => props.onFieldBlur(fieldKey)}
    />
  );
}

/**
 * An exercise's stored rest as text, with a pencil that shows its field
 * (docs/features/session-edit-rest-on-demand.md). A draft or an error keeps
 * the field shown, so nothing typed is hidden.
 */
export default function SessionRestValue(props: SessionRestValueProps) {
  const { fieldId, drafts, errors } = props;
  const fields = restFields(props.exerciseId);
  const [{ key }] = fields;
  const { open, buttonRef, fieldsRef, openAndFocus, close } = useOnDemandFields(
    mustShowFields(fields, drafts, errors),
    [fieldId(key)],
  );

  function pressPencil() {
    const action = pencilAction(fields, open, drafts, errors);
    if (action.kind === "close") {
      action.save.forEach(props.onFieldBlur);
      close();
    } else {
      openAndFocus(fieldId(action.focus.key));
    }
  }

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
        <p style={{ margin: 0 }}>{formatSessionRest(props.restSec)}</p>
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={open}
          aria-label={`Edit rest for ${props.exerciseName}`}
          onClick={pressPencil}
          style={iconToggleStyle(open)}
        >
          <Icon name="edit" color={iconToggleColor(open)} />
        </button>
      </div>
      {open && (
        <div ref={fieldsRef}>
          <RestField {...props} fieldKey={key} />
        </div>
      )}
    </>
  );
}
