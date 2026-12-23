import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { inlineLook, watchStyleWarnings } from "@/testing/buttonLooks";
import RestTimerButton from "./RestTimerButton";

const LOOKS = {
  primary: { running: false, unavailable: false },
  secondary: { running: true, unavailable: false },
  unavailable: { running: false, unavailable: true },
};

afterEach(() => {
  vi.restoreAllMocks();
});

function freshLook(look: keyof typeof LOOKS) {
  const view = render(<RestTimerButton {...LOOKS[look]} onPress={vi.fn()} />);
  const properties = inlineLook(screen.getByRole("button"));
  view.unmount();
  return properties;
}

describe("RestTimerButton", () => {
  it.each([
    ["primary", "secondary"],
    ["primary", "unavailable"],
    ["secondary", "primary"],
    ["secondary", "unavailable"],
    ["unavailable", "primary"],
    ["unavailable", "secondary"],
  ] as const)(
    "looks like a fresh render after moving from %s to %s on the same element (secondary-button-border-longhands criterion 5)",
    (from, to) => {
      const expected = freshLook(to);
      const { rerender } = render(
        <RestTimerButton {...LOOKS[from]} onPress={vi.fn()} />,
      );
      const button = screen.getByRole("button");
      const styleWarnings = watchStyleWarnings();

      rerender(<RestTimerButton {...LOOKS[to]} onPress={vi.fn()} />);

      expect(screen.getByRole("button")).toBe(button);
      expect.soft(inlineLook(button)).toEqual(expected);
      expect.soft(styleWarnings()).toEqual([]);
    },
  );

  it("has no border style in the primary look (criterion 5)", () => {
    expect(freshLook("primary").borderStyle).toBe("none");
  });

  it.each([
    ["primary", "Start rest", null],
    ["secondary", "Stop rest", null],
    ["unavailable", "Start rest", "true"],
  ] as const)(
    "names the %s look %s and marks it unavailable only when it is",
    (look, name, ariaDisabled) => {
      render(<RestTimerButton {...LOOKS[look]} onPress={vi.fn()} />);

      expect(
        screen.getByRole("button", { name }).getAttribute("aria-disabled"),
      ).toBe(ariaDisabled);
    },
  );

  it("reports a press", async () => {
    const onPress = vi.fn();
    const user = userEvent.setup();
    render(<RestTimerButton {...LOOKS.primary} onPress={onPress} />);

    await user.click(screen.getByRole("button", { name: "Start rest" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
