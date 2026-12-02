import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { sanitizeObject } from '../utils/sanitize';

interface RequestValidationSchema {
  body?: AnyZodObject;
  query?: AnyZodObject;
  params?: AnyZodObject;
}

export function validate(schema: RequestValidationSchema) {
  return async function validateRequest<P>(
    req: Request<P>,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      if (schema.params) {
        req.params = (await schema.params.parseAsync(req.params)) as P;
      }
      if (schema.query) {
        const parsedQuery = await schema.query.parseAsync(req.query);
        // Express 5 exposes req.query as a getter-only accessor, so a direct
        // assignment throws. Define an own data property to shadow it.
        Object.defineProperty(req, 'query', {
          value: parsedQuery,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      if (schema.body) {
        // Strip keys beginning with $ or containing . (NoSQL operator injection defense)
        const sanitizedBody = sanitizeObject(req.body);
        req.body = await schema.body.parseAsync(sanitizedBody);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(err);
      } else {
        next(err);
      }
    }
  };
}
