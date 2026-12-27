import { STATUS_CODES } from 'node:http';
import type { FastifyError, FastifyInstance } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { AppError, type ErrorKind } from './errors.ts';

/** The body of every error response. */
export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});

type ErrorBody = z.infer<typeof errorResponseSchema>['error'];

const statusByKind: Record<ErrorKind, number> = {
  not_found: 404,
  conflict: 409,
};

export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler<FastifyError | AppError>((error, request, reply) => {
    const { status, ...body } = describeError(error);
    if (status >= 500) request.log.error({ err: error }, 'Request failed');
    return reply.code(status).send({ error: { ...body, requestId: request.id } });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found',
        requestId: request.id,
      },
    }),
  );
}

function describeError(
  error: FastifyError | AppError,
): Omit<ErrorBody, 'requestId'> & { status: number } {
  if (error instanceof AppError) {
    return {
      status: statusByKind[error.kind],
      code: error.code,
      message: error.message,
    };
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    return {
      status: 400,
      code: 'VALIDATION_ERROR',
      message: `Invalid request ${error.validationContext ?? 'data'}`,
      details: error.validation.map((issue) => ({
        path: issue.instancePath,
        message: issue.message ?? 'Invalid value',
      })),
    };
  }

  // Errors raised by Fastify and its plugins, such as malformed JSON or rate limiting.
  const status = error.statusCode ?? 500;
  if (status >= 400 && status < 500) {
    return { status, code: codeForStatus(status), message: error.message };
  }

  // Anything else is unexpected. The details go to the log, never to the client.
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' };
}

/** 429 becomes TOO_MANY_REQUESTS, 413 becomes PAYLOAD_TOO_LARGE, and so on. */
function codeForStatus(status: number): string {
  return (STATUS_CODES[status] ?? 'Request error')
    .toUpperCase()
    .replaceAll(/[^A-Z]+/g, '_');
}
