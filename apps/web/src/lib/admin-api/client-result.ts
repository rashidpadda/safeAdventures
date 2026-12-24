/**
 * What every admin data client answers with. Failures are values, not exceptions, so a screen has
 * to handle them.
 */
export type ClientError =
  /** Signed in, but this role may not do it. */
  | 'forbidden'
  | 'notFound'
  /** The request was understood and refused; nothing changed. */
  | 'refused'
  /** No answer, or one that could not be read: a change may or may not have happened. */
  | 'unknown';

export type ClientResult<Data> = { ok: true; data: Data } | { ok: false; error: ClientError };

export const succeeded = <Data>(data: Data): ClientResult<Data> => ({ ok: true, data });
export const failed = <Data>(error: ClientError): ClientResult<Data> => ({ ok: false, error });
