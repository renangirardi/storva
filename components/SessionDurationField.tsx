import {
  durationFieldTexts,
  sessionFieldKey,
} from "@/lib/domain/parseSessionField";
import type { DurationSet } from "@/lib/domain/workoutSession";
import MinutesSecondsField from "./MinutesSecondsField";
import type { SessionSetFieldsProps } from "./SessionLoadFields";

/**
 * A duration set's `Minutes` and `Seconds` pair, showing its draft texts
 * when it has them, otherwise the stored duration.
 */
export default function SessionDurationField({
  exerciseId,
  set,
  context,
  fieldId,
  drafts,
  errors,
  onFieldInput,
  onFieldBlur,
}: SessionSetFieldsProps & { set: DurationSet }) {
  const setId = set.id;
  const key = sessionFieldKey({ kind: "duration", exerciseId, setId });
  const draft = drafts[key];
  const { minutes, seconds } =
    draft && "minutes" in draft ? draft : durationFieldTexts(set.durationSec);
  return (
    <MinutesSecondsField
      id={fieldId(key)}
      legend="Duration"
      labelContext={context}
      minutes={minutes}
      seconds={seconds}
      error={errors[key]}
      onMinutesChange={(text) =>
        onFieldInput({
          kind: "duration",
          exerciseId,
          setId,
          minutes: text,
          seconds,
        })
      }
      onSecondsChange={(text) =>
        onFieldInput({
          kind: "duration",
          exerciseId,
          setId,
          minutes,
          seconds: text,
        })
      }
      onBlur={() => onFieldBlur(key)}
    />
  );
}
