import type { RequestHandler } from 'express';
import type { ZodTypeAny, infer as ZodInfer } from 'zod';

type Schemas = {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
};

// Validates and REPLACES req.body/query/params with the parsed (typed, coerced)
// values. On failure the ZodError bubbles to the error handler → 400. Parsed
// output is exposed on req.valid for handlers that want the narrowed type.
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    const valid: Record<string, unknown> = {};
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
      valid.body = req.body;
    }
    if (schemas.query) {
      // req.query is a getter in Express 5; mutate in place rather than reassign.
      const parsedQuery = schemas.query.parse(req.query);
      valid.query = parsedQuery;
      Object.assign(req.query, parsedQuery);
    }
    if (schemas.params) {
      const parsedParams = schemas.params.parse(req.params);
      valid.params = parsedParams;
      Object.assign(req.params, parsedParams);
    }
    (req as unknown as { valid: unknown }).valid = valid;
    next();
  };
}

// Helper to extract a strongly-typed body after validate() has run.
export type Infer<T extends ZodTypeAny> = ZodInfer<T>;
