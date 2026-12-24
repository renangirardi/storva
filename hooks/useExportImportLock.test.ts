import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useExportImportLock } from "./useExportImportLock";

const render = () => renderHook(() => useExportImportLock()).result;

describe("useExportImportLock", () => {
  it("blocks neither flow while nothing holds it", () => {
    const { current } = render();

    expect(current.exporting.blocked).toBe(false);
    expect(current.importing.blocked).toBe(false);
    expect(current.importing.isTaken()).toBe(false);
  });

  it("refuses the other flow before the next render", () => {
    const lock = render();
    const { exporting, importing } = lock.current;

    act(() => {
      expect(exporting.take()).toBe(true);
      expect(importing.isTaken()).toBe(true);
      expect(exporting.isTaken()).toBe(false);
      expect(importing.take()).toBe(false);
    });

    expect(lock.current.importing.blocked).toBe(true);
    expect(lock.current.exporting.blocked).toBe(false);
  });

  it("refuses a second take by the flow that holds it", () => {
    const lock = render();

    act(() => void lock.current.importing.take());

    expect(lock.current.importing.take()).toBe(false);
  });

  it("ignores a release by the flow that doesn't hold it", () => {
    const lock = render();
    act(() => void lock.current.exporting.take());

    act(() => lock.current.importing.free());

    expect(lock.current.importing.blocked).toBe(true);
    expect(lock.current.importing.take()).toBe(false);
  });

  it("lets the other flow take it once freed", () => {
    const lock = render();
    act(() => void lock.current.exporting.take());

    act(() => lock.current.exporting.free());

    expect(lock.current.importing.blocked).toBe(false);
    act(() => expect(lock.current.importing.take()).toBe(true));
    expect(lock.current.exporting.blocked).toBe(true);
  });
});
