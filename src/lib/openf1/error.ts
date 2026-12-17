/*
 * A failed OpenF1 request: an error answer (`status`), a network failure, a cancelled request or
 * data we can't read. In its own module so a test that mocks the client keeps the real class.
 */
export class OpenF1Error extends Error {
  readonly status?: number;

  constructor(message: string, options: { status?: number; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'OpenF1Error';
    this.status = options.status;
  }
}
