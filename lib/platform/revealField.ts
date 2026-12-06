/** Sent on `document` when a field to focus is not on screen. */
export const REVEAL_FIELD_EVENT = "storva:reveal-field";

/**
 * Focuses the element with `id`. When it is not on screen, e.g. a session
 * set's field in a closed row, asks whoever hides it to show and focus it
 * (docs/features/session-edit-sets-on-demand.md, criterion 4).
 */
export function revealAndFocus(id: string, doc: Document = document): void {
  const element = doc.getElementById(id);
  if (element) {
    element.focus();
    return;
  }
  doc.dispatchEvent(
    new CustomEvent<string>(REVEAL_FIELD_EVENT, { detail: id }),
  );
}
