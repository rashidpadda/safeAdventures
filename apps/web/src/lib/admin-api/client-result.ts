/**
 * What every admin data client answers with. Failures are values, not exceptions, so a screen has
 * to handle them.
 */
export type ClientError =
  /** The session is over: the screen sends the person to sign in. */
  | 'signedOut'
  /** Signed in, but this role may not do it. */
  | 'forbidden'
  | 'notFound'
  /** The request was understood and refused; nothing changed. */
  | 'refused'
  /** No answer, or one that could not be read: a change may or may not have happened. */
  | 'unknown';

/** `Reason` lists the refusals a call can explain; the codes come from the shared contract. */
export type ClientResult<Data, Reason extends string = never> =
  | { ok: true; data: Data }
  | { ok: false; error: Exclude<ClientError, 'refused'> }
  | { ok: false; error: 'refused'; reason?: Reason };

export const succeeded = <Data>(data: Data) => ({ ok: true as const, data });
export const failed = <Error extends ClientError>(error: Error) => ({ ok: false as const, error });
export const refused = <Reason extends string>(reason: Reason) => ({
  ok: false as const,
  error: 'refused' as const,
  reason,
});
