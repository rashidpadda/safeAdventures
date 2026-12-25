import { listQuerySchema, updateMemberRequestSchema } from '@safeadventures/shared';
import { z } from 'zod';
import { DomainError } from './domain-error';
import { ZodPipe } from './zod.pipe';

const bookingSchema = z
  .object({
    guests: z.number().int().positive(),
    contact: z.object({ email: z.string().email() }).strict(),
  })
  .strict();

/** The fields named by the refusal of `value`. */
function refusal(schema: z.ZodTypeAny, value: unknown): DomainError {
  try {
    new ZodPipe(schema).transform(value);
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('The value was accepted');
}

const pathsOf = (error: DomainError) => (error.fields ?? []).map((field) => field.path);

describe('ZodPipe', () => {
  it('returns what the schema makes of the input: numbers coerced, defaults filled in', () => {
    const pipe = new ZodPipe(listQuerySchema);

    expect(pipe.transform({ page: '2', q: ' dune ' })).toEqual({
      page: 2,
      pageSize: 25,
      q: 'dune',
    });
  });

  it('refuses with 400 VALIDATION_FAILED, naming each field by its path', () => {
    const error = refusal(bookingSchema, { guests: 'two', contact: { email: 'nobody' } });

    expect([error.status, error.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(pathsOf(error)).toEqual(['guests', 'contact.email']);
    expect(error.fields?.every((field) => field.message.length > 0)).toBe(true);
  });

  it('names each unknown field, nested ones too', () => {
    const value = { guests: 1, role: 'owner', contact: { email: 'a@b.test', admin: true } };

    expect(pathsOf(refusal(bookingSchema, value))).toEqual(['contact.admin', 'role']);
  });

  it('refuses a missing body', () => {
    expect(pathsOf(refusal(bookingSchema, undefined))).toEqual(['']);
  });

  it('keeps the message of a rule on the whole object', () => {
    expect(refusal(updateMemberRequestSchema, {}).fields).toEqual([
      { path: '', message: 'Nothing to change' },
    ]);
  });

  it('lists no more than 20 fields, however many are wrong', () => {
    const value = Object.fromEntries(Array.from({ length: 500 }, (_, at) => [`extra${at}`, 1]));

    expect(refusal(bookingSchema, value).fields).toHaveLength(20);
  });
});
