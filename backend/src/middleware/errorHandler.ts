import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors';
import { logger } from '../utils/logger';
import { config } from '../config';

interface MongoError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  // 1. Zod Validation Errors
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.issues) {
      const path = issue.path.join('.') || 'body';
      fieldErrors[path] = issue.message;
    }

    res.status(422).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        fieldErrors,
      },
    });
    return;
  }

  // 2. Custom AppError
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
      },
    });
    return;
  }

  // 3. JSON body parsing error
  if (err instanceof SyntaxError && 'status' in err && (err as { status: number }).status === 400) {
    res.status(400).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON payload received',
      },
    });
    return;
  }

  // 4. MongoDB Duplicate Key Error (E11000)
  const mongoErr = err as MongoError;
  if (mongoErr && mongoErr.code === 11000) {
    const field = mongoErr.keyValue ? Object.keys(mongoErr.keyValue)[0] : 'field';
    res.status(409).json({
      ok: false,
      error: {
        code: 'CONFLICT',
        message: `A record with this ${field} already exists`,
      },
    });
    return;
  }

  // 5. MongoDB CastError (invalid ObjectId, etc.)
  if (err && typeof err === 'object' && (err as { name?: string }).name === 'CastError') {
    res.status(400).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid ID format or data type',
      },
    });
    return;
  }

  // 6. Express Payload Too Large
  if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.too.large') {
    res.status(413).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Payload too large',
      },
    });
    return;
  }

  // 7. Generic Unhandled Internal Error
  logger.error(
    {
      err,
      url: req.originalUrl,
      method: req.method,
    },
    'Unhandled server error occurred',
  );

  const message = config.isProd
    ? 'Internal server error'
    : (err as Error)?.message || 'Internal server error';

  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL',
      message,
    },
  });
}
