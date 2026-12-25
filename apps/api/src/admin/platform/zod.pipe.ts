import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { DomainError, type FieldError } from './domain-error';

/** Enough to fix a form; an input with thousands of stray keys is not echoed back. */
const MAX_FIELDS = 20;

function fieldsOf(issue: z.ZodIssue): FieldError[] {
  const { message } = issue;
  // One entry per unknown key, so each can be shown where it is.
  const paths =
    issue.code === 'unrecognized_keys'
      ? issue.keys.map((key) => [...issue.path, key])
      : [issue.path];
  return paths.map((path) => ({ path: path.join('.'), message }));
}

/** Parses a body, query or parameter with its shared schema: `@Body(new ZodPipe(schema))`. */
export class ZodPipe<Schema extends z.ZodTypeAny> implements PipeTransform<
  unknown,
  z.output<Schema>
> {
  constructor(private readonly schema: Schema) {}

  transform(value: unknown): z.output<Schema> {
    const parsed = this.schema.safeParse(value);
    if (parsed.success) return parsed.data;
    const fields = parsed.error.issues.flatMap(fieldsOf).slice(0, MAX_FIELDS);
    throw new DomainError(400, 'VALIDATION_FAILED', fields);
  }
}
