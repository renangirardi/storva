import { afterEach, describe, expect, it, vi } from "vitest";
import { REVEAL_FIELD_EVENT, revealAndFocus } from "./revealField";

// session-edit-sets-on-demand criterion 4: Finish workout still focuses an
// invalid field, even when its row hides it.

afterEach(() => {
  document.body.replaceChildren();
});

function listen() {
  const heard = vi.fn<(id: string) => void>();
  const listener = (event: Event) =>
    heard((event as CustomEvent<string>).detail);
  document.addEventListener(REVEAL_FIELD_EVENT, listener);
  return {
    heard,
    stop: () => document.removeEventListener(REVEAL_FIELD_EVENT, listener),
  };
}

describe("revealAndFocus", () => {
  it("focuses a field that is on screen, asking no one to reveal it", () => {
    const input = document.createElement("input");
    input.id = "f-reps-s1";
    document.body.append(input);
    const { heard, stop } = listen();

    revealAndFocus("f-reps-s1");
    stop();

    expect(document.activeElement).toBe(input);
    expect(heard).not.toHaveBeenCalled();
  });

  it("asks for a hidden field to be revealed, naming its id", () => {
    const { heard, stop } = listen();

    revealAndFocus("f-reps-s1");
    stop();

    expect(heard).toHaveBeenCalledExactlyOnceWith("f-reps-s1");
  });

  it("moves no focus when nothing reveals the field", () => {
    const before = document.activeElement;

    revealAndFocus("f-nowhere");

    expect(document.activeElement).toBe(before);
  });

  it("uses the document it is given", () => {
    const other = document.implementation.createHTMLDocument("other");
    const heard = vi.fn();
    other.addEventListener(REVEAL_FIELD_EVENT, heard);
    const { heard: here, stop } = listen();

    revealAndFocus("f-reps-s1", other);
    stop();

    expect(heard).toHaveBeenCalledTimes(1);
    expect(here).not.toHaveBeenCalled();
  });
});
