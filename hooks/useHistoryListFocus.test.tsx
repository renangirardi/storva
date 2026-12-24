import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { HistoryEntry } from "@/lib/domain/historyEntry";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { useHistoryListFocus } from "./useHistoryListFocus";

const entry = (key: number): HistoryEntry => ({
  readable: false,
  key,
  details: {},
  issuePaths: [],
});

function renderFocus(entries: HistoryEntry[]) {
  const onNotFound = vi.fn();
  const hook = {
    current: null as never as ReturnType<typeof useHistoryListFocus>,
  };
  function List({ shown }: { shown: HistoryEntry[] }) {
    const focus = useHistoryListFocus(1, shown, onNotFound);
    hook.current = focus;
    return (
      <ul ref={focus.listRef}>
        <li>
          <button type="button">first</button>
        </li>
      </ul>
    );
  }
  const view = render(<List shown={entries} />);
  return {
    hook,
    onNotFound,
    rerender: (shown: HistoryEntry[]) => view.rerender(<List shown={shown} />),
  };
}

describe("useHistoryListFocus", () => {
  it("reports a row that left history with its dialog open, once", () => {
    const { hook, onNotFound, rerender } = renderFocus([entry(1)]);
    rerender([]);

    act(() => hook.current.onClosedByRemoval(recordKeyId(2)));
    rerender([]);

    expect(onNotFound).toHaveBeenCalledTimes(1);
  });

  it("focuses the first entry when the row is only on another page", () => {
    const { hook, onNotFound } = renderFocus([entry(1)]);

    act(() => hook.current.onClosedByRemoval(recordKeyId(1)));

    expect(document.activeElement?.textContent).toBe("first");
    expect(onNotFound).not.toHaveBeenCalled();
  });
});
