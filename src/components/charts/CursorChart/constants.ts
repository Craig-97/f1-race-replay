interface KeyStep {
  at: number;
  last: number;
  bigStep: number;
}

/* Where each key moves the cursor, before it's kept on the chart */
export const STEP_KEYS: Partial<Record<string, (from: KeyStep) => number>> = {
  ArrowLeft: ({ at }) => at - 1,
  ArrowDown: ({ at }) => at - 1,
  ArrowRight: ({ at }) => at + 1,
  ArrowUp: ({ at }) => at + 1,
  PageDown: ({ at, bigStep }) => at - bigStep,
  PageUp: ({ at, bigStep }) => at + bigStep,
  Home: () => 0,
  End: ({ last }) => last
};
