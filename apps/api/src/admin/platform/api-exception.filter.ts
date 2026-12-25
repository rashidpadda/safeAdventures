import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiError } from '@safeadventures/shared';
import type { Request, Response } from 'express';
import { DomainError } from './domain-error';

/** Any extra key a route already sends stays in the body. */
type ErrorBody = ApiError & Record<string, unknown>;

const DUPLICATE_KEY = 11000;
const CODE_SHAPE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;

export function isDuplicateKey(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === DUPLICATE_KEY;
}

/** Base classes of Mongoose and MongoDB driver errors. */
const DATABASE_ERRORS = ['MongooseError', 'MongoError', 'BSONError'];
/** A line of a stack that names a file position. */
const STACK_FRAME = /^\s+at .+:\d+:\d+\)?$/;

function isDatabaseError(error: object): boolean {
  for (let type = Object.getPrototypeOf(error); type; type = Object.getPrototypeOf(type)) {
    if (DATABASE_ERRORS.includes(type.constructor.name)) return true;
  }
  return false;
}

/** The stack to log. A database error's message holds submitted values, so only its frames go. */
function loggedStack(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  if (!isDatabaseError(error)) return error.stack;
  const frames = (error.stack ?? '').split('\n').filter((line) => STACK_FRAME.test(line));
  return [error.name, ...frames].join('\n');
}

/** Which unique index was broken. Only the text before the driver quotes the value is read. */
function brokenIndex(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return /index: (\S+)/.exec(message.split(' dup key')[0])?.[1] ?? 'unknown';
}

/** A message that is already a code keeps it; otherwise the status names the refusal. */
function codeFor(status: number, message: unknown): string {
  if (typeof message === 'string' && CODE_SHAPE.test(message)) return message;
  return HttpStatus[status] ?? 'ERROR';
}

function fromDomainError({ status, code, fields }: DomainError): ErrorBody {
  return { statusCode: status, code, message: code, ...(fields && { fields }) };
}

/** Adds to Nest's own body, so what clients read today is still there. */
function fromHttpException(exception: HttpException): ErrorBody {
  const statusCode = exception.getStatus();
  const sent = exception.getResponse();
  const body = typeof sent === 'string' ? { message: sent } : (sent as Record<string, unknown>);
  const message = (body.message ?? exception.message) as ApiError['message'];
  return { ...body, message, statusCode, code: codeFor(statusCode, message) };
}

/** Body parser errors carry the status and say whether their message may be shown. */
function isClientError(error: unknown): error is Error & { status: number; expose: true } {
  const { status, expose } = (error ?? {}) as { status?: unknown; expose?: unknown };
  return expose === true && typeof status === 'number' && status >= 400 && status < 500;
}

/** The one place an error becomes a response: `{ statusCode, code, message, fields? }`. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const body = this.bodyFor(exception, http.getRequest<Request & { id?: unknown }>());
    const response = http.getResponse<Response>();
    // Half a file cannot become an error any more: break the connection so it is not kept.
    if (response.headersSent) response.destroy();
    else response.status(body.statusCode).json(body);
  }

  private bodyFor(exception: unknown, request: Request & { id?: unknown }): ErrorBody {
    if (exception instanceof DomainError) return fromDomainError(exception);
    if (exception instanceof HttpException && exception.getStatus() !== 500) {
      return fromHttpException(exception);
    }
    // The driver's message holds the value, often an email: neither logged nor repeated.
    if (isDuplicateKey(exception)) {
      const index = brokenIndex(exception);
      this.logger.warn(`Request ${String(request.id)}: duplicate key on index ${index}`);
      return { statusCode: 409, code: codeFor(409, null), message: codeFor(409, null) };
    }
    if (isClientError(exception)) {
      const { status, message } = exception;
      return { statusCode: status, code: codeFor(status, message), message };
    }
    this.logger.error(`Request ${String(request.id)} failed`, loggedStack(exception));
    return { statusCode: 500, code: 'INTERNAL', message: 'Internal server error' };
  }
}
