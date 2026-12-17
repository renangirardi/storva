// A stand-in for `window.AudioContext` that records what the code asks of
// it: created contexts, `resume()` calls, oscillators (type, frequency,
// start and stop times) and the gain automation, for the rest timer's beep
// (docs/features/rest-timer-beep.md).

export interface RecordedOscillator {
  type: string;
  frequency: number;
  startedAt: number | null;
  stoppedAt: number | null;
  gainEvents: { kind: "set" | "ramp"; value: number; time: number }[];
  connectedToDestination: boolean;
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  /** State a new context starts in. */
  static initialState: "suspended" | "running" = "suspended";
  /** Makes the constructor throw, or `resume()` reject. */
  static constructorError: Error | null = null;
  static resumeError: Error | null = null;

  static reset() {
    FakeAudioContext.instances = [];
    FakeAudioContext.initialState = "suspended";
    FakeAudioContext.constructorError = null;
    FakeAudioContext.resumeError = null;
  }

  state: "suspended" | "running" | "closed" = FakeAudioContext.initialState;
  currentTime = 5;
  destination = { kind: "destination" };
  resumeCalls = 0;
  closeCalls = 0;
  oscillators: RecordedOscillator[] = [];

  constructor() {
    if (FakeAudioContext.constructorError) {
      throw FakeAudioContext.constructorError;
    }
    FakeAudioContext.instances.push(this);
  }

  resume(): Promise<void> {
    this.resumeCalls += 1;
    if (FakeAudioContext.resumeError) {
      return Promise.reject(FakeAudioContext.resumeError);
    }
    this.state = "running";
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closeCalls += 1;
    this.state = "closed";
    return Promise.resolve();
  }

  createGain() {
    const events: RecordedOscillator["gainEvents"] = [];
    const node = {
      events,
      target: null as unknown,
      gain: {
        setValueAtTime: (value: number, time: number) =>
          events.push({ kind: "set", value, time }),
        linearRampToValueAtTime: (value: number, time: number) =>
          events.push({ kind: "ramp", value, time }),
      },
      connect: (target: unknown) => {
        node.target = target;
      },
    };
    return node;
  }

  createOscillator() {
    const record: RecordedOscillator = {
      type: "",
      frequency: 0,
      startedAt: null,
      stoppedAt: null,
      gainEvents: [],
      connectedToDestination: false,
    };
    this.oscillators.push(record);
    const destination = this.destination;
    let viaGain: ReturnType<FakeAudioContext["createGain"]> | null = null;
    const node = {
      set type(value: string) {
        record.type = value;
      },
      get type() {
        return record.type;
      },
      frequency: {
        set value(value: number) {
          record.frequency = value;
        },
        get value() {
          return record.frequency;
        },
      },
      connect: (gain: ReturnType<FakeAudioContext["createGain"]>) => {
        viaGain = gain;
        record.gainEvents = gain.events;
      },
      start: (time: number) => {
        record.startedAt = time;
        record.connectedToDestination = viaGain?.target === destination;
      },
      stop: (time: number) => {
        record.stoppedAt = time;
        record.connectedToDestination = viaGain?.target === destination;
      },
    };
    return node;
  }
}

/** Installs the fake as `window.AudioContext` and returns a restore. */
export function installFakeAudioContext(): () => void {
  FakeAudioContext.reset();
  const scope = window as unknown as Record<string, unknown>;
  const before = {
    AudioContext: scope.AudioContext,
    webkitAudioContext: scope.webkitAudioContext,
  };
  scope.AudioContext = FakeAudioContext;
  scope.webkitAudioContext = undefined;
  return () => {
    scope.AudioContext = before.AudioContext;
    scope.webkitAudioContext = before.webkitAudioContext;
  };
}
