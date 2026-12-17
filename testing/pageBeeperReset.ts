// `useRestBeep` keeps one beeper for the page load, so a test file would
// carry its AudioContext from one test to the next. A test file that wants a
// fresh page load per test mocks the adapter with this factory: the real
// adapter runs, behind a handle that `resetPageBeeper` swaps for a new one.

const pageBeeperHandle = {
  reset: () => {},
};

export async function restBeeperWithReset(
  importOriginal: () => Promise<typeof import("@/lib/platform/restBeeper")>,
) {
  const actual = await importOriginal();
  return {
    ...actual,
    createRestBeeper: () => {
      let inner = actual.createRestBeeper();
      pageBeeperHandle.reset = () => {
        inner = actual.createRestBeeper();
      };
      return {
        unlock: () => inner.unlock(),
        beep: () => inner.beep(),
      };
    },
  };
}

/** A fresh page load: the next Start creates a new context. */
export function resetPageBeeper() {
  pageBeeperHandle.reset();
}
