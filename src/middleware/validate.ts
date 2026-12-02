import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';

type Part = 'body' | 'query' | 'params';

/**
 * Validates a request part with a Zod schema. The parsed (coerced, defaulted) value is
 * stored on `req.valid[part]`; Express 5 makes `req.query` read-only, so we never overwrite it.
 */
export function validate(schema: ZodTypeAny, part: Part = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) return next(result.error);
    req.valid = { ...req.valid, [part]: result.data };
    next();
  };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      valid?: Partial<Record<Part, unknown>>;
    }
  }
}

export function valid<S extends ZodTypeAny>(req: Request, part: Part, _schema: S): z.infer<S> {
  return req.valid?.[part] as z.infer<S>;
}
