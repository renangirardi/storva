import { useOnDemandFields } from "@/hooks/useOnDemandFields";
import { formatSetValue } from "@/lib/domain/formatHistoryEntry";
import {
  mustShowFields,
  pencilAction,
  setFields,
  type FieldFocus,
} from "@/lib/domain/onDemandFields";
import { iconToggleColor, iconToggleStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";
import Icon from "./Icon";
import { minutesSecondsInputId } from "./MinutesSecondsField";
import SessionSetDone from "./SessionSetDone";
import SessionDurationField from "./SessionDurationField";
import SessionLoadFields, {
  type SessionSetFieldsProps,
} from "./SessionLoadFields";

export interface SessionSetValuesProps extends SessionSetFieldsProps {
  /** 1-based; the set's number on screen. */
  position: number;
  exerciseName: string;
  /** The DOM id of the Done checkbox. */
  doneId: string;
  onDoneChange: (done: boolean) => void;
}

/**
 * A set's stored value as text, with a pencil that shows its fields
 * (docs/features/session-edit-sets-on-demand.md). A field holding a draft or
 * an error keeps them shown, so nothing typed is hidden.
 */
export default function SessionSetValues(props: SessionSetValuesProps) {
  const { exerciseId, set, fieldId, drafts, errors, onFieldBlur } = props;
  const fields = setFields(exerciseId, set);
  function domId({ key, part }: FieldFocus): string {
    return part ? minutesSecondsInputId(fieldId(key), part) : fieldId(key);
  }

  const { open, buttonRef, fieldsRef, openAndFocus, close } = useOnDemandFields(
    mustShowFields(fields, drafts, errors),
    fields.flatMap(({ key, kind }) =>
      kind === "time"
        ? [domId({ key, part: "minutes" }), domId({ key, part: "seconds" })]
        : [domId({ key })],
    ),
  );

  function pressPencil() {
    const action = pencilAction(fields, open, drafts, errors);
    if (action.kind === "close") {
      action.save.forEach(onFieldBlur);
      close();
    } else {
      openAndFocus(domId(action.focus));
    }
  }

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
        <p style={{ margin: 0 }}>{formatSetValue(set)}</p>
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={open}
          aria-label={`Edit set ${props.position} of ${props.exerciseName}`}
          onClick={pressPencil}
          style={iconToggleStyle(open)}
        >
          <Icon name="edit" color={iconToggleColor(open)} />
        </button>
        <SessionSetDone {...props} />
      </div>
      {open && (
        <div ref={fieldsRef}>
          <SessionSetFieldsView {...props} />
        </div>
      )}
    </>
  );
}

function SessionSetFieldsView(props: SessionSetValuesProps) {
  const { set } = props;
  return set.kind === "load" ? (
    <SessionLoadFields {...props} set={set} />
  ) : (
    <SessionDurationField {...props} set={set} />
  );
}
