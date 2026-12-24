import type { Ref } from "react";
import {
  historyRowDeleteLabel,
  isAddressableKey,
} from "@/lib/domain/formatHistoryEntry";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import HistoryListItem from "./HistoryListItem";
import type { HistoryRowActions } from "./HistoryRowDelete";

export interface HistoryEntryRowsProps {
  /** The entries of the page shown. */
  entries: readonly HistoryEntry[];
  actions: HistoryRowActions;
  ref: Ref<HTMLUListElement>;
}

/** The list of one `/history` page; its row delete buttons are numbered. */
export default function HistoryEntryRows({
  entries,
  actions,
  ref,
}: HistoryEntryRowsProps) {
  const deletable = entries.filter((entry) => !isAddressableKey(entry.key));
  return (
    <ul ref={ref} style={{ margin: 0, padding: 0, listStyle: "none" }}>
      {entries.map((entry) => (
        <HistoryListItem
          key={recordKeyId(entry.key)}
          entry={entry}
          deleteLabel={historyRowDeleteLabel(
            deletable.indexOf(entry) + 1,
            deletable.length,
          )}
          actions={actions}
        />
      ))}
    </ul>
  );
}
