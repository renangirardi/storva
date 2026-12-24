import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { markHistoryEntryDeleted } from "./useHistoryDeletedNotice";
import { useHistoryLine } from "./useHistoryLine";

function Line() {
  const { line, lineRef, showLine } = useHistoryLine();
  return (
    <>
      <button type="button" onClick={() => showLine("Gone.")}>
        show
      </button>
      {line && (
        <p ref={lineRef} tabIndex={-1} role="status">
          {line.message}
        </p>
      )}
    </>
  );
}

describe("useHistoryLine", () => {
  it("shows no line and moves no focus without a delete", () => {
    render(<Line />);

    expect(screen.queryByRole("status")).toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it("focuses the line on arrival from a delete", () => {
    markHistoryEntryDeleted();

    render(<Line />);

    expect(document.activeElement?.textContent).toBe("Deleted from history.");
  });

  it("focuses the line again when the same message is shown again", () => {
    render(<Line />);
    fireEvent.click(screen.getByRole("button"));
    screen.getByRole("button").focus();

    fireEvent.click(screen.getByRole("button"));

    expect(document.activeElement).toBe(screen.getByRole("status"));
  });
});
