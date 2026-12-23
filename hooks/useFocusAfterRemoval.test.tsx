import { act, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFocusAfterRemoval } from "./useFocusAfterRemoval";

const TARGETS = ["first", "second"];

function setup(presentIds: readonly string[], targets: readonly string[]) {
  render(
    <>
      {targets.map((id) => (
        <button key={id} id={id} type="button">
          {id}
        </button>
      ))}
    </>,
  );
  return renderHook(({ present }) => useFocusAfterRemoval(present, TARGETS), {
    initialProps: { present: presentIds },
  });
}

const button = (name: string) => screen.getByRole("button", { name });

describe("useFocusAfterRemoval", () => {
  it("waits for the item to leave before moving focus", () => {
    const { result, rerender } = setup(["a"], TARGETS);

    act(() => result.current("a"));
    expect(document.activeElement).toBe(document.body);
    rerender({ present: [] });

    expect(document.activeElement).toBe(button("first"));
  });

  it("moves focus when the item had already left", () => {
    const { result } = setup([], TARGETS);

    act(() => result.current("a"));

    expect(document.activeElement).toBe(button("first"));
  });

  it("falls back to the next target on screen", () => {
    const { result } = setup([], ["second"]);

    act(() => result.current("a"));

    expect(document.activeElement).toBe(button("second"));
  });

  it("leaves focus alone when no target is on screen", () => {
    const { result } = setup([], []);

    act(() => result.current("a"));

    expect(document.activeElement).toBe(document.body);
  });

  it("moves focus once per removal, not again on later list changes", () => {
    const { result, rerender } = setup([], TARGETS);
    act(() => result.current("a"));
    button("second").focus();

    rerender({ present: ["b"] });

    expect(document.activeElement).toBe(button("second"));
  });

  it("does not move focus when an item leaves without being reported", () => {
    const { rerender } = setup(["a"], TARGETS);

    rerender({ present: [] });

    expect(document.activeElement).toBe(document.body);
  });
});

describe("useFocusAfterRemoval with a fallback", () => {
  function removeWith(
    targets: readonly string[],
    fallback: () => HTMLElement | null,
  ) {
    render(
      <>
        {[...targets, "other"].map((id) => (
          <button key={id} id={id} type="button">
            {id}
          </button>
        ))}
      </>,
    );
    const { result } = renderHook(() =>
      useFocusAfterRemoval([], TARGETS, fallback),
    );
    act(() => result.current("a"));
  }

  it("focuses what the fallback finds when no target is on screen", () => {
    removeWith([], () => document.getElementById("other"));

    expect(document.activeElement).toBe(button("other"));
  });

  it("prefers a target on screen to the fallback", () => {
    removeWith(["second"], () => document.getElementById("other"));

    expect(document.activeElement).toBe(button("second"));
  });

  it("leaves focus alone when the fallback finds nothing", () => {
    removeWith([], () => null);

    expect(document.activeElement).toBe(document.body);
  });
});
