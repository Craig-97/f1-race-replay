/*
 * A step that can't work from the data it was given: no timed laps, too few samples. Retrying
 * won't help until the data changes, so it isn't an OpenF1 failure. Thrown by pure helpers that
 * don't know the session; the data layer turns it into `NotReplayableError`.
 */
export class MissingDataError extends Error {
  constructor(problem: string) {
    super(problem);
    this.name = 'MissingDataError';
  }
}
