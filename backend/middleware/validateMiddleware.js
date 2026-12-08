import { createError } from '../utils/errors.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const msg = result.error.errors.map((e) => e.message).join(', ');
      return next(createError(400, msg, 'VALIDATION_ERROR'));
    }
    req.body = result.data;
    return next();
  };
}
