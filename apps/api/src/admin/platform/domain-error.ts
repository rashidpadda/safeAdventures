export interface FieldError {
  path: string;
  message: string;
}

/**
 * A rule's refusal. Services throw it without knowing about HTTP bodies; the exception filter turns
 * it into the one error shape.
 */
export class DomainError extends Error {
  constructor(
    readonly status: number,
    /** `UPPER_SNAKE`; the screens decide on it. */
    readonly code: string,
    readonly fields?: FieldError[],
  ) {
    super(code);
    this.name = DomainError.name;
  }
}
