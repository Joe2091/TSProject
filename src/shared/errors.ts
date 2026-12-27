export type ErrorKind = 'not_found' | 'conflict';

/**
 * An expected failure that is safe to show to the client.
 * It says what went wrong, not which HTTP status to send: that mapping lives in
 * error-handler.ts, so business logic stays independent of HTTP.
 */
export class AppError extends Error {
  readonly kind: ErrorKind;
  readonly code: string;

  constructor(kind: ErrorKind, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.kind = kind;
    this.code = code;
  }
}
