import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { InProgressSessions } from "@/lib/db/getInProgressSessions";
import { recordKeyId } from "@/lib/domain/recordKeyId";
import { useFocusAfterDiscard } from "./useFocusAfterDiscard";
import type { LiveQueryState } from "./useLiveQuery";

type State = LiveQueryState<InProgressSessions>;

const ready = (...keys: string[]): State => ({
  status: "ready",
  value: {
    readable: undefined,
    unreadable: keys.map((key) => ({ key }) as never),
  },
});

function Area({ session }: { session: State }) {
  const { sectionsRef, handleDiscarded } = useFocusAfterDiscard(session);
  return (
    <div ref={sectionsRef}>
      <div data-unreadable-workouts>
        <h2 tabIndex={-1}>Workouts</h2>
      </div>
      <h2 tabIndex={-1}>Sessions</h2>
      <button type="button" onClick={() => handleDiscarded(recordKeyId("a"))}>
        Report discard
      </button>
    </div>
  );
}

// `fireEvent` does not move focus to the button it clicks.
const discard = () =>
  fireEvent.click(screen.getByRole("button", { name: "Report discard" }));
const heading = () => screen.getByRole("heading", { name: "Sessions" });

describe("useFocusAfterDiscard", () => {
  it("waits for the session to leave, then skips the workouts heading", () => {
    const { rerender } = render(<Area session={ready("a")} />);

    discard();
    expect(document.activeElement).toBe(document.body);
    rerender(<Area session={ready()} />);

    expect(document.activeElement).toBe(heading());
  });

  it("moves focus when the session had already left", () => {
    render(<Area session={ready()} />);

    discard();

    expect(document.activeElement).toBe(heading());
  });

  it("does not move focus when a session leaves without a discard", () => {
    const { rerender } = render(<Area session={ready("a")} />);

    rerender(<Area session={ready()} />);

    expect(document.activeElement).toBe(document.body);
  });

  it("does not move focus while the sessions are not known", () => {
    const { rerender } = render(<Area session={ready("a")} />);
    discard();

    rerender(<Area session={{ status: "loading" }} />);

    expect(document.activeElement).toBe(document.body);
  });
});
